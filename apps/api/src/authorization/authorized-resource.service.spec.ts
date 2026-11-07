import type { PoolClient } from 'pg';
import { describe, expect, it, vi } from 'vitest';
import type { DbService } from '../db/db.service';
import { AuthorizationContext, issueContext, requestContext } from './authorization-context';
import { AuthorizedResourceService, type AuthorizedOperation } from './authorized-resource.service';
import { OwnedResourceRepository } from './owned-resource.repository';
const now = Date.parse('2030-01-01T00:00:00Z'); // controlled fixture clock, never wall time
const owner = '10000000-0000-4000-8000-000000000001';
const resource = { kind: 'journey' as const, id: '10000000-0000-4000-8000-000000000002' };
const foreign = '10000000-0000-4000-8000-000000000003';
function principal(mutation = true) {
  const request = {};
  issueContext(request, { ownerId: owner, digest: Buffer.alloc(32, 1), expiresAt: new Date(now + 60000).toISOString(), mutation });
  return requestContext(request);
}
function setup() {
  let clock = now, revoked = false, expireDuringOperation = false;
  const query = vi.fn(async (sql: string, values?: unknown[]) => {
    if (sql.includes('FROM skillbot_s0.journeys')) {
      if (expireDuringOperation) clock += 60000;
      return { rowCount: values?.[0] === resource.id && values?.[1] === owner ? 1 : 0, rows: [] };
    }
    if (sql.includes('revoked_at IS NULL')) return { rowCount: !revoked && clock < now + 60000 ? 1 : 0, rows: [] };
    return { rowCount: 1, rows: [] };
  });
  const release = vi.fn();
  const service = new AuthorizedResourceService({ acquire: async () => ({ query, release } as unknown as PoolClient) } as unknown as DbService,
    new OwnedResourceRepository());
  return { service, query, release, expire: () => { clock += 60000; }, revoke: () => { revoked = true; },
    expireDuring: () => { expireDuringOperation = true; } };
}
describe('C2 closed owner operations — scripted client only', () => {
  it('rejects fabricated/read-to-write context without DB access', async () => {
    const s = setup();
    await expect(s.service.execute(new AuthorizationContext(), { kind: 'write-check', resource })).rejects.toMatchObject({ status: 401 });
    await expect(s.service.execute(principal(false), { kind: 'write-check', resource })).rejects.toMatchObject({ status: 403 });
    expect(s.query).not.toHaveBeenCalled();
  });
  it('uses fixed actual operation with owner predicate, locks digest and rechecks before commit', async () => {
    const s = setup();
    expect(await s.service.execute(principal(), { kind: 'write-check', resource })).toEqual({ authorized: true });
    const sql = s.query.mock.calls.map(([sql]) => sql);
    expect(sql.findIndex(x => x.includes('FOR UPDATE'))).toBeLessThan(sql.findIndex(x => x.includes('revoked_at IS NULL')));
    expect(sql.filter(x => x.includes('revoked_at IS NULL'))).toHaveLength(2);
    const operation = s.query.mock.calls.find(([text]) => text.includes('FROM skillbot_s0.journeys'))!;
    expect(operation[0]).toContain('j.id=$1 AND j.owner_session_id=$2');
    expect(operation[1]).toEqual([resource.id, owner]);
    expect(sql.at(-1)).toBe('COMMIT');
    expect(sql.some(x => /UPDATE|DELETE|INSERT/.test(x) && !x.includes('FOR UPDATE'))).toBe(false);
    expect(s.release).toHaveBeenCalledWith(false);
  });
  it('owning A never permits reading/writing B, unknown B has identical404', async () => {
    const s = setup();
    await s.service.execute(principal(), { kind: 'inspect', resource });
    for (const kind of ['inspect', 'write-check'] as const) {
      for (const id of [foreign, '10000000-0000-4000-8000-000000000009']) {
        await expect(s.service.execute(principal(), { kind, resource: { ...resource, id } })).rejects.toMatchObject({ status: 404, message: 'Resource not found' });
        expect(s.query.mock.calls.at(-1)![0]).toBe('ROLLBACK');
      }
    }
    expect(s.service).not.toHaveProperty('access');
    expect(s.service).not.toHaveProperty('query');
  });
  it('rejects guest_sessions/SQL/callback escapes even after successfully inspecting owned A', async () => {
    const s = setup();
    await s.service.execute(principal(), { kind: 'inspect', resource });
    s.query.mockClear();
    const attempts = [
      { kind: 'inspect', resource: { kind: 'guest_sessions', id: foreign } },
      { kind: 'write-check', resource: { kind: 'guest_sessions', id: foreign } },
      { kind: 'inspect', resource, sql: 'SELECT * FROM skillbot_s0.guest_sessions WHERE id=$1', values: [foreign] },
      { kind: 'write-check', resource, sql: 'UPDATE skillbot_s0.guest_sessions SET revoked_at=NULL WHERE id=$1', values: [foreign] },
      { kind: 'inspect', resource: { ...resource, table: 'guest_sessions' } },
    ];
    for (const input of attempts) {
      await expect(s.service.execute(principal(), input as AuthorizedOperation)).rejects.toMatchObject({ status: 404 });
    }
    const callback = vi.fn();
    const legacyCall = s.service.execute.bind(s.service) as (...args: unknown[]) => Promise<unknown>;
    await expect(legacyCall(principal(), { kind: 'inspect', resource }, callback)).rejects.toMatchObject({ status: 404 });
    expect(callback).not.toHaveBeenCalled(); expect(s.query).not.toHaveBeenCalled();
  });
  it.each(['expire', 'revoke'] as const)('post-guard %s denies operation and rolls back', async reason => {
    const s = setup(); const context = principal(); s[reason]();
    await expect(s.service.execute(context, { kind: 'write-check', resource })).rejects.toMatchObject({ status: 401 });
    expect(s.query.mock.calls.some(([sql]) => sql.includes('FROM skillbot_s0.journeys'))).toBe(false);
    expect(s.query.mock.calls.at(-1)![0]).toBe('ROLLBACK');
    expect(s.query.mock.calls.some(([sql]) => sql === 'COMMIT')).toBe(false);
  });
  it('expiry during operation rolls back; safe inspection remains READ ONLY', async () => {
    const s = setup(); s.expireDuring();
    await expect(s.service.execute(principal(), { kind: 'write-check', resource })).rejects.toMatchObject({ status: 401 });
    expect(s.query.mock.calls.at(-1)![0]).toBe('ROLLBACK');
    const read = setup(); await read.service.execute(principal(false), { kind: 'inspect', resource });
    expect(read.query.mock.calls[0]![0]).toContain('READ ONLY');
  });
});
