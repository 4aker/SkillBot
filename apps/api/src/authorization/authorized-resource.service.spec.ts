import { type PoolClient } from 'pg';
import { describe, expect, it, vi } from 'vitest';
import type { DbService } from '../db/db.service';
import { AuthorizationContext, issueContext, requestContext } from './authorization-context';
import { AuthorizedResourceService } from './authorized-resource.service';
import { OwnedResourceRepository } from './owned-resource.repository';
const owner = '10000000-0000-4000-8000-000000000001';
const resource = { kind: 'journey' as const, id: '10000000-0000-4000-8000-000000000002' };
function principal(mutation = true) {
  const request = {};
  issueContext(request, { ownerId: owner, digest: Buffer.alloc(32, 1), expiresAt: '2026-11-06T00:00:00Z', mutation });
  return requestContext(request);
}
function setup() {
  let active = true, owned = true;
  const query = vi.fn(async (sql: string, _values?: unknown[]) => {
    if (sql.includes('FROM skillbot_s0.journeys')) return { rowCount: owned ? 1 : 0, rows: [] };
    if (sql.includes('revoked_at IS NULL')) return { rowCount: active ? 1 : 0, rows: [] };
    return { rowCount: 1, rows: [] };
  });
  const release = vi.fn();
  const service = new AuthorizedResourceService({ acquire: async () => ({ query, release } as unknown as PoolClient) } as unknown as DbService,
    new OwnedResourceRepository());
  return { service, query, release, expire: () => { active = false; }, foreign: () => { owned = false; } };
}
describe('C2 authenticated owner transactions — scripted client only', () => {
  it('rejects plain/forged context and read context used for write', async () => {
    const s = setup();
    await expect(s.service.access(new AuthorizationContext(), resource, 'write', async () => null)).rejects.toMatchObject({ status: 401 });
    await expect(s.service.access(principal(false), resource, 'write', async () => null)).rejects.toMatchObject({ status: 403 });
    expect(s.query).not.toHaveBeenCalled();
  });
  it('locks old digest and rechecks session+owner before write and before commit', async () => {
    const s = setup();
    await s.service.access(principal(), resource, 'write', tx => tx.query('UPDATE synthetic SET value=$1 WHERE id=$2', ['safe', resource.id]));
    const sql = s.query.mock.calls.map(([sql]) => sql);
    expect(sql.findIndex(x => x.includes('FOR UPDATE'))).toBeLessThan(sql.findIndex(x => x.includes('revoked_at IS NULL')));
    expect(sql.filter(x => x.includes('revoked_at IS NULL'))).toHaveLength(3);
    expect(sql.at(-1)).toBe('COMMIT');
    expect(s.release).toHaveBeenCalledWith(false);
  });
  it('revocation/expiry after guard or after callback delay prevents mutation', async () => {
    const s = setup();
    await expect(s.service.access(principal(), resource, 'write', async tx => {
      s.expire(); // cached guard remains, but fresh server predicate no longer succeeds
      return tx.query('UPDATE synthetic SET value=$1', ['forbidden']);
    })).rejects.toMatchObject({ status: 401 });
    expect(s.query.mock.calls.some(([sql]) => sql.startsWith('UPDATE synthetic'))).toBe(false);
    expect(s.query.mock.calls.at(-1)![0]).toBe('ROLLBACK');
  });
  it('expiry during write rolls back entire transaction, no commit', async () => {
    const s = setup();
    await expect(s.service.access(principal(), resource, 'write', async tx => {
      await tx.query('UPDATE synthetic SET value=$1', ['tentative']); s.expire();
    })).rejects.toMatchObject({ status: 401 });
    expect(s.query.mock.calls.at(-1)![0]).toBe('ROLLBACK');
    expect(s.query.mock.calls.some(([sql]) => sql === 'COMMIT')).toBe(false);
  });
  it('foreign and unknown resource both404, no action, no fallback', async () => {
    const s = setup(); s.foreign(); const action = vi.fn();
    await expect(s.service.access(principal(), resource, 'write', action)).rejects.toMatchObject({ status: 404, message: 'Resource not found' });
    expect(action).not.toHaveBeenCalled();
  });
  it('expired/revoked between guard and transaction denies action; DB error sanitized503', async () => {
    const s = setup(); const context = principal(); s.expire(); const action = vi.fn();
    await expect(s.service.access(context, resource, 'write', action)).rejects.toMatchObject({ status: 401 });
    expect(action).not.toHaveBeenCalled();
    const failed = new AuthorizedResourceService({ acquire: async () => { throw new Error('SYNTHETIC_SQL_SECRET'); } } as unknown as DbService,
      new OwnedResourceRepository());
    await expect(failed.access(principal(), resource, 'write', action)).rejects.toMatchObject({ status: 503, message: 'Private storage unavailable' });
  });
  it('does not commit a fire-and-forget callback query', async () => {
    const s = setup();
    await expect(s.service.access(principal(), resource, 'write', async tx => {
      void tx.query('UPDATE synthetic SET value=$1', ['not-awaited']);
    })).rejects.toMatchObject({ status: 403 });
    expect(s.query.mock.calls.at(-1)![0]).toBe('ROLLBACK');
    expect(s.query.mock.calls.some(([sql]) => sql === 'COMMIT')).toBe(false);
  });
  it('safe read uses READ ONLY and escaped transaction handle cannot be reused', async () => {
    const s = setup(); let escaped: (() => Promise<unknown>) | undefined;
    await s.service.access(principal(false), resource, 'read', async tx => {
      escaped = () => tx.query('SELECT 1'); return null;
    });
    expect(s.query.mock.calls[0]![0]).toContain('READ ONLY');
    await expect(escaped!()).rejects.toMatchObject({ status: 401 });
  });
});
