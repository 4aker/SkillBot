import { randomBytes, randomUUID } from 'node:crypto';
import { Pool, type PoolClient } from 'pg';
import { afterAll, describe, expect, it } from 'vitest';
import type { DbService } from '../db/db.service';
import { GuestSessionRepository } from './guest-session.repository';

// SOURCE ONLY in this dispatch. A future reviewer must authorize the exact runner,
// fixture lifecycle and isolated test role grants BEFORE setting this opt-in flag.
// No migrations, role creation, cleanup or production fixture access in this file.
const requested = process.env.C1_SESSION_DB_TEST === 'DISPOSABLE_CI';
const allowed = requested && process.env.GITHUB_ACTIONS === 'true' &&
  process.env.PGHOST === '127.0.0.1' && process.env.PGDATABASE === 'skillbot_s0_ci' &&
  process.env.PGUSER === 's0_guest_test' && process.env.PGPASSWORD === 's0_guest_fixture_only';
if (requested && !allowed) throw new Error('C1 session tests require approved disposable CI fixture');

const suite = allowed ? describe : describe.skip;
suite('C1 real PostgreSQL17 critical negatives — NOT RUN until approved disposable CI', () => {
  const pool = new Pool({
    host: '127.0.0.1', port: 5432, database: 'skillbot_s0_ci',
    user: 's0_guest_test', password: 's0_guest_fixture_only',
    max: 4, connectionTimeoutMillis: 1000, application_name: 'c1-disposable-tests',
  });
  pool.on('error', () => undefined);
  const repo = new GuestSessionRepository({ acquire: () => pool.connect() } as unknown as DbService);
  const digest = () => randomBytes(32); // fixture digests only, no real credentials
  afterAll(async () => { await pool.end(); });

  it('two concurrent rotate calls yield exactly one winner, same owner/expiry, old digest invalid', async () => {
    const old = digest(), a = digest(), b = digest();
    const created = await repo.create(randomUUID(), old, 60);
    const outcomes = await Promise.all([repo.rotate(old, a), repo.rotate(old, b)]);
    expect(outcomes.filter(Boolean)).toHaveLength(1);
    expect(outcomes.find(Boolean)).toMatchObject({ ownerId: created.ownerId, expiresAt: created.expiresAt });
    expect(await repo.resolve(old)).toBeNull();
    const active = await Promise.all([repo.resolve(a), repo.resolve(b)]);
    expect(active.filter(Boolean)).toHaveLength(1);
  });

  it('rotate first: stale revoke cannot revoke winning new token or fall back to UUID', async () => {
    const old = digest(), next = digest();
    const created = await repo.create(randomUUID(), old, 60);
    expect(await repo.rotate(old, next)).not.toBeNull();
    expect(await repo.revoke(old)).toBeNull();
    expect(await repo.resolve(next)).toMatchObject({ ownerId: created.ownerId, expiresAt: created.expiresAt });
  });

  it('revoke first: rotate cannot resurrect token, repeat revoke loses', async () => {
    const old = digest(), next = digest();
    await repo.create(randomUUID(), old, 60);
    expect(await repo.revoke(old)).not.toBeNull();
    expect(await repo.rotate(old, next)).toBeNull();
    expect(await repo.revoke(old)).toBeNull();
    expect(await repo.resolve(old)).toBeNull();
    expect(await repo.resolve(next)).toBeNull();
  });

  it('concurrent rotate/revoke has one winner and never resurrects a revoked session', async () => {
    const old = digest(), next = digest();
    await repo.create(randomUUID(), old, 60);
    const [rotated, revoked] = await Promise.all([repo.rotate(old, next), repo.revoke(old)]);
    expect([rotated, revoked].filter(Boolean)).toHaveLength(1);
    expect(await repo.resolve(old)).toBeNull();
    expect(Boolean(await repo.resolve(next))).toBe(Boolean(rotated));
  });

  it('unknown and already-expired credentials cannot resolve, rotate or revoke', async () => {
    const old = digest();
    // Direct expired fixture, not a production API: created<expiry<server clock.
    await pool.query(`INSERT INTO skillbot_s0.guest_sessions
      (id, token_digest, created_at, updated_at, expires_at, revoked_at)
      VALUES ($1, $2, clock_timestamp()-interval '120 seconds',
        clock_timestamp()-interval '120 seconds', clock_timestamp()-interval '60 seconds', NULL)`,
    [randomUUID(), old]);
    expect(await repo.resolve(digest())).toBeNull();
    expect(await repo.resolve(old)).toBeNull();
    expect(await repo.rotate(old, digest())).toBeNull();
    expect(await repo.revoke(old)).toBeNull();
  });

  it('expiry while waiting for row lock is rechecked using post-lock server time', async () => {
    const old = digest(), next = digest();
    const created = await repo.create(randomUUID(), old, 60);
    const blocker = await pool.connect();
    let waiter: PoolClient | undefined;
    let discardWaiter = false;
    let discardBlocker = false;
    let pending: Promise<{ value: unknown; error?: never } | { error: unknown; value?: never }> | undefined;
    try {
      waiter = await pool.connect();
      const waiterClient = waiter;
      const blockerPid = (await blocker.query<{ pid: number }>('SELECT pg_backend_pid() AS pid')).rows[0]!.pid;
      const waiterPid = (await waiter.query<{ pid: number }>('SELECT pg_backend_pid() AS pid')).rows[0]!.pid;
      await blocker.query('BEGIN');
      const locked = await blocker.query<{ active: boolean }>(`SELECT expires_at > clock_timestamp() AS active
        FROM skillbot_s0.guest_sessions WHERE id = $1 FOR UPDATE`, [created.ownerId]);
      expect(locked.rows[0]!.active).toBe(true);
      // Test-only client shim widens timeouts for observation, NOT production policy.
      // Production250ms lock bound has its own adapter unit negative; no fixture sleeps.
      const observedClient = {
        query: async (sql: string, values?: unknown[]) => {
          if (sql.includes('FOR UPDATE')) {
            await waiterClient.query("SET LOCAL lock_timeout = '10s'");
            await waiterClient.query("SET LOCAL statement_timeout = '10s'");
            await waiterClient.query("SET LOCAL idle_in_transaction_session_timeout = '15s'");
          }
          return waiterClient.query(sql, values);
        },
        release: (discard?: boolean) => { discardWaiter ||= Boolean(discard); }, // test owns client until settlement
      } as unknown as PoolClient;
      const waitingRepo = new GuestSessionRepository({ acquire: async () => observedClient } as unknown as DbService);
      pending = waitingRepo.rotate(old, next).then(
        (value) => ({ value }), (error: unknown) => ({ error }),
      );
      const deadline = performance.now() + 3000;
      let blocked = false;
      while (performance.now() < deadline) {
        const state = await blocker.query<{ blocked: boolean }>(
          'SELECT $1::int = ANY(pg_blocking_pids($2::int)) AS blocked', [blockerPid, waiterPid],
        );
        if (state.rows[0]!.blocked) { blocked = true; break; }
      }
      // Failure to observe blocking is a failed synchronization precondition, never PASS.
      expect(blocked).toBe(true);
      // Expire only AFTER waiter is proven blocked, using current server time. Its
      // transaction-start now() is older, so a stale time predicate would wrongly rotate.
      await blocker.query(`UPDATE skillbot_s0.guest_sessions SET expires_at = clock_timestamp()
        WHERE id = $1`, [created.ownerId]);
      await blocker.query('COMMIT');
      const outcome = await pending;
      if ('error' in outcome) throw outcome.error;
      expect(outcome.value).toBeNull();
      expect(await repo.resolve(old)).toBeNull();
      expect(await repo.resolve(next)).toBeNull();
    } finally {
      // Release blocker BEFORE waiting for the waiter, even on assertion/query failure.
      try {
        await blocker.query('ROLLBACK');
      } catch {
        discardBlocker = true;
      } finally {
        blocker.release(discardBlocker);
        try {
          await pending;
        } finally {
          waiter?.release(discardWaiter);
        }
      }
    }
  }, 20000);

  it('unique digest collision rolls back rotation, keeping original credential and owner active', async () => {
    const old = digest(), other = digest();
    const created = await repo.create(randomUUID(), old, 60);
    await repo.create(randomUUID(), other, 60);
    await expect(repo.rotate(old, other)).rejects.toThrow('Guest session credential collision');
    expect(await repo.resolve(old)).toMatchObject({ ownerId: created.ownerId, expiresAt: created.expiresAt });
    expect(await repo.resolve(other)).not.toBeNull();
  });
});
