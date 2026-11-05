import { describe, expect, it, vi } from 'vitest';
import type { PoolClient } from 'pg';
import type { DbService } from '../db/db.service';
import { GuestSessionRepository } from './guest-session.repository';
import {
  GuestSessionCollisionError, GuestSessionLimitedError, GuestSessionUnavailableError,
} from './guest-session.types';

const oldDigest = Buffer.alloc(32, 1);
const newDigest = Buffer.alloc(32, 2);
const row = { id: '00000000-0000-4000-8000-000000000001',
  expires_at: new Date('2026-11-05T00:01:00Z'), checked_at: new Date('2026-11-05T00:00:00Z') };

type Reply = { rows: unknown[]; rowCount: number };
function setup(reply?: (sql: string, values?: unknown[]) => Reply | Promise<Reply>) {
  const query = vi.fn(async (sql: string, values?: unknown[]) =>
    reply ? reply(sql, values) : { rows: [], rowCount: 0 });
  const release = vi.fn();
  const client = { query, release } as unknown as PoolClient;
  const acquire = vi.fn().mockResolvedValue(client);
  const repo = new GuestSessionRepository({ acquire } as unknown as DbService);
  return { repo, query, release, acquire };
}

describe('C1 PostgreSQL adapter unit negatives — scripted client, NOT real DB proof', () => {
  it('locks by old digest before a new clock statement; mutation never rewrites owner/expiry', async () => {
    const { repo, query, release } = setup((sql) => {
      if (sql.includes('FOR UPDATE')) return { rows: [{ id: row.id }], rowCount: 1 };
      if (sql.includes('UPDATE skillbot_s0.guest_sessions')) return { rows: [row], rowCount: 1 };
      return { rows: [], rowCount: 0 };
    });
    expect((await repo.rotate(oldDigest, newDigest))!.ownerId).toBe(row.id);
    const calls = query.mock.calls;
    const lock = calls.findIndex(([sql]) => sql.includes('FOR UPDATE'));
    const update = calls.findIndex(([sql]) => sql.includes('UPDATE skillbot_s0.guest_sessions'));
    expect(update).toBeGreaterThan(lock);
    expect(calls[lock]![1]).toEqual([oldDigest]);
    expect(calls[update]![1]).toEqual([oldDigest, newDigest]);
    const sql = calls[update]![0];
    expect(sql).toContain('clock_timestamp()');
    expect(sql).toContain('s.token_digest = $1');
    expect(sql).toContain('s.revoked_at IS NULL AND s.expires_at > clock.t');
    expect(sql).not.toMatch(/SET\s+id\s*=|expires_at\s*=|created_at\s*=/);
    expect(calls.at(-1)![0]).toBe('COMMIT');
    expect(release).toHaveBeenCalledWith(false);
  });

  it('does no mutation on stale/missing digest, and no UUID-only fallback', async () => {
    const { repo, query } = setup();
    expect(await repo.rotate(oldDigest, newDigest)).toBeNull();
    expect(await repo.revoke(oldDigest)).toBeNull();
    expect(query.mock.calls.some(([sql]) => sql.includes('UPDATE skillbot_s0.guest_sessions'))).toBe(false);
  });

  it('expired/revoked predicate miss AFTER row lock has no successful receipt', async () => {
    const { repo, query } = setup((sql) => sql.includes('FOR UPDATE')
      ? { rows: [{ id: row.id }], rowCount: 1 } : { rows: [], rowCount: 0 });
    expect(await repo.revoke(oldDigest)).toBeNull();
    const update = query.mock.calls.find(([sql]) => sql.includes('UPDATE skillbot_s0.guest_sessions'))!;
    expect(update[0]).toContain('revoked_at = clock.t');
    expect(update[1]).toEqual([oldDigest]);
  });

  it('resolve checks active digest at server clock and returns no digest', async () => {
    const { repo, query } = setup((sql) => sql.includes('SELECT s.id')
      ? { rows: [row], rowCount: 1 } : { rows: [], rowCount: 0 });
    const result = await repo.resolve(oldDigest);
    const read = query.mock.calls.find(([sql]) => sql.includes('SELECT s.id'))!;
    expect(read[0]).toContain('revoked_at IS NULL AND expires_at > clock.t');
    expect(read[0]).not.toContain('now()');
    expect(read[1]).toEqual([oldDigest]);
    expect(Object.keys(result!)).toEqual(['ownerId', 'expiresAt', 'checkedAt']);
  });

  it.each(['23505', '08006'])('rolls back and sanitizes DB errors (%s), no commit', async (code) => {
    const secretDetail = 'SYNTHETIC_TOKEN_DIGEST_OR_SQL_PARAMETER';
    const { repo, query, release } = setup((sql) => {
      if (sql.includes('FOR UPDATE')) throw Object.assign(new Error(secretDetail), { code });
      return { rows: [], rowCount: 0 };
    });
    const error = await repo.rotate(oldDigest, newDigest).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(code === '23505' ? GuestSessionCollisionError : GuestSessionUnavailableError);
    expect(String(error)).not.toContain(secretDetail);
    expect(error).not.toHaveProperty('cause');
    expect(query.mock.calls.at(-1)![0]).toBe('ROLLBACK');
    expect(query.mock.calls.some(([sql]) => sql === 'COMMIT')).toBe(false);
    expect(release).toHaveBeenCalledOnce();
  });

  it('commit failure never returns successful rotate; broken rollback discards client', async () => {
    const { repo, release } = setup((sql) => {
      if (sql === 'COMMIT' || sql === 'ROLLBACK') throw new Error('synthetic connection loss');
      if (sql.includes('FOR UPDATE')) return { rows: [{ id: row.id }], rowCount: 1 };
      if (sql.includes('UPDATE skillbot_s0.guest_sessions')) return { rows: [row], rowCount: 1 };
      return { rows: [], rowCount: 0 };
    });
    await expect(repo.rotate(oldDigest, newDigest)).rejects.toBeInstanceOf(GuestSessionUnavailableError);
    expect(release).toHaveBeenCalledWith(true);
  });

  it.each([{ total: 1000, recent: 0, retry_after: 1 }, { total: 10, recent: 10, retry_after: 25 }])(
    'bootstrap budget denies before INSERT, preserves lifetime rows %#', async (budget) => {
      const { repo, query, release } = setup((sql) => sql.includes('count(*)::int')
        ? { rows: [budget], rowCount: 1 } : { rows: [], rowCount: 0 });
      await expect(repo.create(row.id, newDigest, 60)).rejects.toMatchObject({
        retryAfterSeconds: budget.total === 1000 ? 60 : 25,
      });
      expect(query.mock.calls.some(([sql]) => sql.includes('INSERT INTO'))).toBe(false);
      expect(query.mock.calls.some(([sql]) => /DELETE FROM|TRUNCATE/.test(sql))).toBe(false);
      expect(release).toHaveBeenCalledWith(false);
    },
  );

  it('bootstrap counts/inserts after dedicated advisory lock with DB-derived TTL', async () => {
    const { repo, query } = setup((sql) => {
      if (sql.includes('count(*)::int')) return { rows: [], rowCount: 0 };
      if (sql.includes('INSERT INTO')) return { rows: [row], rowCount: 1 };
      return { rows: [], rowCount: 0 };
    });
    expect(await repo.create(row.id, newDigest, 60)).toMatchObject({ ownerId: row.id });
    const calls = query.mock.calls;
    const lock = calls.findIndex(([sql]) => sql.includes('pg_advisory_xact_lock'));
    const count = calls.findIndex(([sql]) => sql.includes('count(*)::int'));
    const insert = calls.findIndex(([sql]) => sql.includes('INSERT INTO'));
    expect(calls[lock]![1]).toEqual([150003]);
    expect(count).toBeGreaterThan(lock);
    expect(insert).toBeGreaterThan(count);
    expect(calls[insert]![1]).toEqual([row.id, newDigest, 60]);
    expect(calls[insert]![0]).toContain("clock.t + $3 * interval '1 second'");
    expect(calls[0]![0]).toBe('BEGIN ISOLATION LEVEL READ COMMITTED');
    expect(calls.at(-1)![0]).toBe('COMMIT');
  });

  it('bootstrap lock timeout maps to bounded retry429; rotate timeout stays unavailable', async () => {
    const { repo, release } = setup((sql) => {
      if (sql.includes('pg_advisory_xact_lock') || sql.includes('FOR UPDATE')) {
        throw Object.assign(new Error('synthetic contention'), { code: '55P03' });
      }
      return { rows: [], rowCount: 0 };
    });
    await expect(repo.create(row.id, newDigest, 60)).rejects.toMatchObject({ retryAfterSeconds: 1 });
    await expect(repo.rotate(oldDigest, newDigest)).rejects.toBeInstanceOf(GuestSessionUnavailableError);
    expect(release).toHaveBeenCalledTimes(2);
  });

  it('pool acquisition saturation is bounded admission failure; ordinary DB errors stay unavailable', async () => {
    const { repo, acquire, release } = setup();
    acquire.mockRejectedValueOnce(new Error('timeout exceeded when trying to connect'));
    await expect(repo.create(row.id, newDigest, 60)).rejects.toMatchObject({ retryAfterSeconds: 1 });
    acquire.mockRejectedValueOnce(new Error('synthetic credential/connection failure'));
    await expect(repo.create(row.id, newDigest, 60)).rejects.toBeInstanceOf(GuestSessionUnavailableError);
    expect(release).not.toHaveBeenCalled();
  });

  it('fifth in-flight bootstrap is rejected without queued pool acquisition', async () => {
    const { repo, acquire } = setup();
    const releaseWaiters: Array<(client: PoolClient) => void> = [];
    acquire.mockImplementation(() => new Promise<PoolClient>((resolve) => releaseWaiters.push(resolve)));
    const pending = Array.from({ length: 4 }, () => repo.create(row.id, newDigest, 60).catch((e: unknown) => e));
    await expect(repo.create(row.id, newDigest, 60)).rejects.toBeInstanceOf(GuestSessionLimitedError);
    expect(acquire).toHaveBeenCalledTimes(4);
    const query = vi.fn().mockRejectedValue(new Error('synthetic stop'));
    const release = vi.fn();
    for (const finish of releaseWaiters) finish({ query, release } as unknown as PoolClient);
    await Promise.all(pending);
    expect(release).toHaveBeenCalledTimes(4);
  });
});
