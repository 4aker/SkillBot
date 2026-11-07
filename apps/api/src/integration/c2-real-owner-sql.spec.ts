import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import type { ExecutionContext } from '@nestjs/common';
import type { Pool, PoolClient } from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { DbService } from '../db/db.service';
import { GuestCookiePolicy } from '../guest-sessions/guest-cookie.policy';
import { GuestSessionRepository } from '../guest-sessions/guest-session.repository';
import { GuestSessionService } from '../guest-sessions/guest-session.service';
import { PrivateRequestGuard } from '../authorization/private-request.guard';
import { requestContext } from '../authorization/authorization-context';
import { AuthorizedResourceService, type AuthorizedOperation } from '../authorization/authorized-resource.service';
import { OwnedResourceRepository, type PrivateResource } from '../authorization/owned-resource.repository';
import { csrfProof } from '../authorization/csrf-proof';
import { fixturePool, integrationAllowed, options, seedChain, waitForBlock, verifyIdentity } from './disposable-fixture';

const suite = integrationAllowed ? describe : describe.skip;
suite('c2-real-owner-sql — actual PG17 C1+C2 only', () => {
  let setup: Pool, app: Pool, probe: Pool;
  let a: Awaited<ReturnType<typeof seedChain>>, b: Awaited<ReturnType<typeof seedChain>>;
  let sessions: GuestSessionService, guard: PrivateRequestGuard, service: AuthorizedResourceService;
  const db = (pool: Pool) => ({ acquire: () => pool.connect() } as unknown as DbService);
  beforeAll(async () => {
    setup = fixturePool('s0_migrator'); app = fixturePool('s0_guest_app'); probe = fixturePool('s0_c2_probe');
    await verifyIdentity(setup, 's0_migrator'); await verifyIdentity(app, 's0_guest_app'); await verifyIdentity(probe, 's0_c2_probe');
    a = await seedChain(setup); b = await seedChain(setup);
    sessions = new GuestSessionService(new GuestSessionRepository(db(app)), new GuestCookiePolicy(options), options);
    guard = new PrivateRequestGuard(sessions, new GuestCookiePolicy(options), options);
    service = new AuthorizedResourceService(db(probe), new OwnedResourceRepository());
  });
  afterAll(async () => { await Promise.all([setup?.end(), app?.end(), probe?.end()]); });
  async function principal(s: typeof a, method = 'POST') {
    const request = { method, rawHeaders: ['Host', '127.0.0.1:5173', 'Origin', options.cookie.origin,
      'Cookie', `skillbot_guest_dev=${s.token}`, 'X-CSRF-Token', csrfProof(s.token, s.id, s.expiresAt, options.cookie.origin)] };
    const response = { setHeader: () => undefined, removeHeader: () => undefined };
    await guard.canActivate({ switchToHttp: () => ({ getRequest: () => request, getResponse: () => response }) } as unknown as ExecutionContext);
    return requestContext(request);
  }
  const resources = (s: typeof a): PrivateResource[] => [
    { kind: 'journey', id: s.journey }, { kind: 'consent', id: s.consent, journeyId: s.journey },
    { kind: 'attempt', id: s.attempt, journeyId: s.journey },
    { kind: 'evidence', id: s.evidence, attemptId: s.attempt, journeyId: s.journey },
  ];
  it('real owner SELECTs authorize own four resource chains and reveal only authorized boolean', async () => {
    for (const s of [a, b]) for (const resource of resources(s)) for (const kind of ['inspect', 'write-check'] as const) {
      expect(await service.execute(await principal(s, kind === 'inspect' ? 'GET' : 'POST'), { kind, resource })).toEqual({ authorized: true });
    }
  });
  it('foreign unknown and parent substitutions return indistinguishable404 without unscoped fallback', async () => {
    const context = await principal(b);
    for (const resource of resources(a)) {
      const cases = [resource, { ...resource, id: randomUUID() }];
      if ('journeyId' in resource) cases.push({ ...resource, journeyId: b.journey });
      if (resource.kind === 'evidence') cases.push({ ...resource, attemptId: b.attempt });
      for (const target of cases) for (const kind of ['inspect', 'write-check'] as const) {
        await expect(service.execute(context, { kind, resource: target })).rejects.toMatchObject({ status: 404, message: 'Resource not found' });
      }
    }
    // Same owner but wrong parent also denies: parent is not merely an owner hint.
    const contextA = await principal(a);
    for (const resource of resources(a)) {
      if ('journeyId' in resource) await expect(service.execute(contextA, { kind: 'inspect', resource: { ...resource, journeyId: b.journey } })).rejects.toMatchObject({ status: 404 });
    }
    await expect(service.execute(contextA, { kind: 'inspect', resource: { kind: 'evidence', id: a.evidence, attemptId: b.attempt, journeyId: a.journey } })).rejects.toMatchObject({ status: 404 });
  });
  it('owned A cannot authorize foreign guest_sessions SQL table owner or callback escapes', async () => {
    const context = await principal(a); const resource = resources(a)[0]!;
    await service.execute(context, { kind: 'inspect', resource });
    for (const input of [
      { kind: 'inspect', resource: { kind: 'guest_sessions', id: b.id } },
      { kind: 'write-check', resource, sql: 'UPDATE skillbot_s0.guest_sessions SET revoked_at=NULL', owner: b.id },
      { kind: 'inspect', resource: { ...resource, table: 'guest_sessions' } },
    ]) await expect(service.execute(context, input as AuthorizedOperation)).rejects.toMatchObject({ status: 404 });
    expect(service).not.toHaveProperty('query'); expect(service).not.toHaveProperty('access');
    const before = (await setup.query('SELECT token_digest,revoked_at FROM skillbot_s0.guest_sessions WHERE id=$1', [b.id])).rows[0];
    await expect((service.execute.bind(service) as (...args: unknown[]) => Promise<unknown>)(context, { kind: 'inspect', resource }, () => { throw new Error('must not execute'); })).rejects.toMatchObject({ status: 404 });
    expect((await setup.query('SELECT token_digest,revoked_at FROM skillbot_s0.guest_sessions WHERE id=$1', [b.id])).rows[0]).toEqual(before);
  });
  it('actual ACLs keep guest runtime domain-blind and probe narrowly locked without DDL or domain writes', async () => {
    for (const [pool, sql] of [
      [app, 'SELECT * FROM skillbot_s0.journeys'], [probe, 'SELECT * FROM skillbot_s0.outbox_events'],
      [probe, 'SELECT * FROM skillbot_s0.migration_history'], [probe, 'DELETE FROM skillbot_s0.guest_sessions'],
      [probe, 'UPDATE skillbot_s0.guest_sessions SET token_digest=token_digest'],
      [probe, 'UPDATE skillbot_s0.guest_sessions SET revoked_at=clock_timestamp()'],
      [probe, 'UPDATE skillbot_s0.journeys SET updated_at=clock_timestamp()'],
      [probe, 'CREATE TABLE skillbot_s0.forbidden_probe(id int)'],
    ] as const) {
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        await expect(client.query(sql)).rejects.toMatchObject({ code: '42501' });
      } finally { await client.query('ROLLBACK'); client.release(); }
    }
    expect((await probe.query(`SELECT has_table_privilege(current_user,'skillbot_s0.guest_sessions','INSERT') AS allowed`)).rows[0].allowed).toBe(false);
  });
  it('guard-authenticated context becomes invalid after real C1 rotate revoke or server expiry', async () => {
    for (const state of ['rotate', 'revoke', 'expire']) {
      const s = await seedChain(setup); const context = await principal(s);
      if (state === 'expire') await setup.query('UPDATE skillbot_s0.guest_sessions SET expires_at=clock_timestamp() WHERE id=$1', [s.id]);
      else await sessions[state === 'rotate' ? 'rotate' : 'revoke'](s.token);
      await expect(service.execute(context, { kind: 'write-check', resource: resources(s)[0]! })).rejects.toMatchObject({ status: 401 });
      expect(await sessions.resolve(s.token)).toBeNull();
    }
    // READ ONLY has no digest row lock: expire after the real owner SELECT and
    // require the final active check to ROLLBACK instead of returning a stale grant.
    const s = await seedChain(setup), context = await principal(s, 'GET');
    const connection = await probe.connect(); const statements: string[] = [];
    try {
      const forwarding = { query: async (sql: string, values?: unknown[]) => {
        statements.push(sql); const result = await connection.query(sql, values);
        if (sql.includes('FROM skillbot_s0.journeys')) await setup.query('UPDATE skillbot_s0.guest_sessions SET expires_at=clock_timestamp() WHERE id=$1', [s.id]);
        return result;
      }, release: () => undefined } as unknown as PoolClient;
      const reading = new AuthorizedResourceService({ acquire: async () => forwarding } as unknown as DbService, new OwnedResourceRepository());
      await expect(reading.execute(context, { kind: 'inspect', resource: resources(s)[0]! })).rejects.toMatchObject({ status: 401 });
      expect(statements).toContain('ROLLBACK'); expect(statements).not.toContain('COMMIT');
    } finally { connection.release(); }
  });
  it('digest lock waiter observes committed expiry or changed digest then rolls back without COMMIT', async () => {
    for (const change of ['expiry', 'digest']) {
      const s = await seedChain(setup), context = await principal(s);
      const blocker = await setup.connect(), waiter = await probe.connect();
      const statements: string[] = []; let pending: Promise<unknown> | undefined;
      try {
        const bp = (await blocker.query('SELECT pg_backend_pid() AS pid')).rows[0].pid;
        const wp = (await waiter.query('SELECT pg_backend_pid() AS pid')).rows[0].pid;
        await blocker.query('BEGIN'); await blocker.query('SELECT id FROM skillbot_s0.guest_sessions WHERE id=$1 FOR UPDATE', [s.id]);
        const forwarding = { query: async (sql: string, values?: unknown[]) => {
          statements.push(sql);
          // Observation-only timeout widening, same real SQL/connection; not production timing proof.
          if (sql.includes('FOR UPDATE')) { await waiter.query("SET LOCAL lock_timeout='5s'"); await waiter.query("SET LOCAL statement_timeout='5s'"); }
          return waiter.query(sql, values);
        }, release: () => undefined } as unknown as PoolClient;
        const waiting = new AuthorizedResourceService({ acquire: async () => forwarding } as unknown as DbService, new OwnedResourceRepository());
        pending = waiting.execute(context, { kind: 'write-check', resource: resources(s)[0]! }).then(() => ({ status: 200 }), error => error);
        await waitForBlock(setup, bp, wp);
        await blocker.query(change === 'expiry'
          ? 'UPDATE skillbot_s0.guest_sessions SET expires_at=clock_timestamp() WHERE id=$1'
          : 'UPDATE skillbot_s0.guest_sessions SET token_digest=$2 WHERE id=$1', change === 'expiry' ? [s.id] : [s.id, Buffer.alloc(32, 99)]);
        await blocker.query('COMMIT');
        expect(await pending).toMatchObject({ status: 401 });
        expect(statements).toContain('ROLLBACK'); expect(statements).not.toContain('COMMIT');
        expect(statements.some(sql => sql.includes('FROM skillbot_s0.journeys'))).toBe(false);
      } finally {
        await blocker.query('ROLLBACK'); blocker.release();
        await pending; waiter.release();
      }
    }
  }, 20000);
  it('C1 revoke waits behind C2 digest lock and cannot resurrect or bypass current credential', async () => {
    const s = await seedChain(setup), context = await principal(s);
    const connection = await probe.connect(); let reached!: () => void, release!: () => void;
    const locked = new Promise<void>(resolve => { reached = resolve; });
    const resume = new Promise<void>(resolve => { release = resolve; });
    let pending: Promise<unknown> | undefined, revoke: Promise<unknown> | undefined;
    const c1 = await app.connect();
    try {
      const bp = (await connection.query('SELECT pg_backend_pid() AS pid')).rows[0].pid;
      const wp = (await c1.query('SELECT pg_backend_pid() AS pid')).rows[0].pid;
      const wrapped = { query: async (sql: string, values?: unknown[]) => {
        const result = await connection.query(sql, values);
        if (sql.includes('FOR UPDATE')) { await connection.query("SET LOCAL idle_in_transaction_session_timeout='10s'"); reached(); await resume; }
        return result;
      }, release: () => undefined } as unknown as PoolClient;
      const c1forward = { query: async (sql: string, values?: unknown[]) => {
        if (sql.includes('FOR UPDATE')) { await c1.query("SET LOCAL lock_timeout='5s'"); await c1.query("SET LOCAL statement_timeout='5s'"); }
        return c1.query(sql, values);
      }, release: () => undefined } as unknown as PoolClient;
      const protectedService = new AuthorizedResourceService({ acquire: async () => wrapped } as unknown as DbService, new OwnedResourceRepository());
      pending = protectedService.execute(context, { kind: 'write-check', resource: resources(s)[0]! }).then(value => value, error => error);
      await Promise.race([locked, new Promise((_, reject) => setTimeout(() => reject(new Error('lock barrier timeout')), 3000))]);
      const c1repo = new GuestSessionRepository({ acquire: async () => c1forward } as unknown as DbService);
      revoke = c1repo.revoke(s.digest).then(value => value, error => error);
      await waitForBlock(setup, bp, wp); release();
      expect(await pending).toEqual({ authorized: true }); expect(await revoke).toMatchObject({ ownerId: s.id });
      expect(await sessions.resolve(s.token)).toBeNull();
    } finally { release(); await Promise.all([pending, revoke]); connection.release(); c1.release(); }
  }, 20000);
});
