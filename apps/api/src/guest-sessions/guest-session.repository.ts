import { Injectable } from '@nestjs/common';
import type { PoolClient, QueryResultRow } from 'pg';
import { DbService } from '../db/db.service';
import {
  GuestSessionCollisionError,
  GuestSessionLimitedError,
  GuestSessionUnavailableError,
  type GuestSessionRecord,
} from './guest-session.types';

// Distinct from baseline migration advisory key150002. No new table or IP state.
const BOOTSTRAP_LOCK_KEY = 150003;
const SESSION_COLUMNS = 'id, expires_at, checked_at';
interface SessionRow extends QueryResultRow {
  id: string;
  expires_at: Date;
  checked_at: Date;
}
interface BudgetRow extends QueryResultRow {
  total: number;
  recent: number;
  retry_after: number;
}

function record(row: SessionRow | undefined): GuestSessionRecord | null {
  return row ? { ownerId: row.id, expiresAt: row.expires_at, checkedAt: row.checked_at } : null;
}

function errorCode(error: unknown): string | undefined {
  if (typeof error !== 'object' || error === null || !('code' in error)) return undefined;
  return typeof error.code === 'string' ? error.code : undefined;
}

@Injectable()
export class GuestSessionRepository {
  private bootstrapInFlight = 0;

  constructor(private readonly db: DbService) {}

  private async transaction<T>(
    bootstrap: boolean,
    action: (client: PoolClient) => Promise<T>,
  ): Promise<T> {
    let client: PoolClient | undefined;
    let discard = false;
    try {
      try {
        client = await this.db.acquire();
      } catch (error) {
        // pg has no timeout error code for exhausted pool acquisition.
        if (
          bootstrap && error instanceof Error &&
          /timeout exceeded when trying to connect|connection timeout/i.test(error.message)
        ) throw new GuestSessionLimitedError(1);
        throw error;
      }
      await client.query('BEGIN ISOLATION LEVEL READ COMMITTED');
      await client.query("SET LOCAL lock_timeout = '250ms'");
      await client.query("SET LOCAL statement_timeout = '1s'");
      await client.query("SET LOCAL idle_in_transaction_session_timeout = '2s'");
      const result = await action(client);
      await client.query('COMMIT');
      return result;
    } catch (error) {
      if (client) {
        try {
          await client.query('ROLLBACK');
        } catch {
          discard = true;
        }
      }
      if (error instanceof GuestSessionLimitedError) throw error;
      if (errorCode(error) === '23505') throw new GuestSessionCollisionError();
      if (bootstrap && errorCode(error) === '55P03') throw new GuestSessionLimitedError(1);
      throw new GuestSessionUnavailableError();
    } finally {
      client?.release(discard);
    }
  }

  /** Insertion primitive only for the explicitly configured disposable test profile. */
  async create(id: string, digest: Buffer, ttlSeconds: number): Promise<GuestSessionRecord> {
    if (!Number.isInteger(ttlSeconds) || ttlSeconds < 60 || ttlSeconds > 3600 || digest.length !== 32) {
      throw new GuestSessionUnavailableError();
    }
    if (this.bootstrapInFlight >= 4) throw new GuestSessionLimitedError(1);
    this.bootstrapInFlight++;
    try {
      return await this.transaction(true, async (client) => {
        await client.query('SELECT pg_advisory_xact_lock($1)', [BOOTSTRAP_LOCK_KEY]);
        // New statement after lock: clock_timestamp(), never transaction-start now().
        const budget = await client.query<BudgetRow>(`
          WITH clock AS MATERIALIZED (SELECT clock_timestamp() AS t)
          SELECT count(*)::int AS total,
            count(*) FILTER (WHERE created_at > clock.t - interval '60 seconds')::int AS recent,
            coalesce(ceil(extract(epoch FROM (
              min(created_at) FILTER (WHERE created_at > clock.t - interval '60 seconds')
              + interval '60 seconds' - clock.t
            )))::int, 1) AS retry_after
          FROM skillbot_s0.guest_sessions CROSS JOIN clock GROUP BY clock.t
        `);
        const counts = budget.rows[0];
        // Empty table produces no group; all lifetime rows include revoked/expired ones.
        if (counts && counts.total >= 1000) throw new GuestSessionLimitedError(60);
        if (counts && counts.recent >= 10) {
          throw new GuestSessionLimitedError(Math.min(60, Math.max(1, counts.retry_after)));
        }
        const inserted = await client.query<SessionRow>(`
          WITH clock AS MATERIALIZED (SELECT clock_timestamp() AS t)
          INSERT INTO skillbot_s0.guest_sessions
            (id, token_digest, created_at, updated_at, expires_at, revoked_at)
          SELECT $1, $2, clock.t, clock.t, clock.t + $3 * interval '1 second', NULL FROM clock
          RETURNING id, expires_at, created_at AS checked_at
        `, [id, digest, ttlSeconds]);
        const created = record(inserted.rows[0]);
        if (!created) throw new GuestSessionUnavailableError();
        return created;
      });
    } finally {
      this.bootstrapInFlight--;
    }
  }

  async resolve(digest: Buffer): Promise<GuestSessionRecord | null> {
    if (digest.length !== 32) throw new GuestSessionUnavailableError();
    return this.transaction(false, async (client) => {
      const result = await client.query<SessionRow>(`
        WITH clock AS MATERIALIZED (SELECT clock_timestamp() AS t)
        SELECT s.id, s.expires_at, clock.t AS checked_at
        FROM skillbot_s0.guest_sessions s CROSS JOIN clock
        WHERE token_digest = $1 AND revoked_at IS NULL AND expires_at > clock.t
      `, [digest]);
      return record(result.rows[0]);
    });
  }

  private async mutate(oldDigest: Buffer, newDigest?: Buffer): Promise<GuestSessionRecord | null> {
    if (oldDigest.length !== 32 || (newDigest && newDigest.length !== 32)) {
      throw new GuestSessionUnavailableError();
    }
    return this.transaction(false, async (client) => {
      // Lock by presented digest, NOT UUID. A waiter loses if a prior rotate changed it.
      const locked = await client.query('SELECT id FROM skillbot_s0.guest_sessions WHERE token_digest = $1 FOR UPDATE', [oldDigest]);
      if (locked.rowCount !== 1) return null;
      // Separate statement guarantees server time sampled AFTER row-lock acquisition.
      // Recheck digest/revocation/expiry even if an earlier resolve() succeeded.
      const result = await client.query<SessionRow>(`
        WITH clock AS MATERIALIZED (SELECT clock_timestamp() AS t), changed AS (
          UPDATE skillbot_s0.guest_sessions s
          SET ${newDigest ? 'token_digest = $2' : 'revoked_at = clock.t'},
              updated_at = greatest(s.updated_at, clock.t)
          FROM clock
          WHERE s.token_digest = $1 AND s.revoked_at IS NULL AND s.expires_at > clock.t
          RETURNING s.id, s.expires_at, clock.t AS checked_at
        ) SELECT ${SESSION_COLUMNS} FROM changed
      `, newDigest ? [oldDigest, newDigest] : [oldDigest]);
      return record(result.rows[0]);
    });
  }

  rotate(oldDigest: Buffer, newDigest: Buffer): Promise<GuestSessionRecord | null> {
    return this.mutate(oldDigest, newDigest);
  }

  revoke(oldDigest: Buffer): Promise<GuestSessionRecord | null> {
    return this.mutate(oldDigest);
  }
}
