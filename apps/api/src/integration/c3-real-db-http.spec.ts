import 'reflect-metadata';
import { randomBytes } from 'node:crypto';
import { type DynamicModule, type INestApplication } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { request as httpRequest, type IncomingHttpHeaders } from 'node:http';
import type { AddressInfo } from 'node:net';
import type { Pool, PoolClient } from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { DbService } from '../db/db.service';
import { GuestSessionService } from '../guest-sessions/guest-session.service';
import { guestTokenDigest } from '../guest-sessions/guest-token';
import { SessionTransportModule } from '../session-transport/session-transport.module';
import { csrfProof } from '../authorization/csrf-proof';
import { fixturePool, integrationAllowed, options, seedSession, verifyIdentity } from './disposable-fixture';

interface Reply { status: number; headers: IncomingHttpHeaders; text: string }
const suite = integrationAllowed ? describe : describe.skip;
suite('c3-real-db-http — disconnected Nest with real C1 and PG17', () => {
  let setup: Pool, appPool: Pool, app: INestApplication, port: number;
  // Instrumentation forwards EVERY real query. Only two tests use it to hold COMMIT
  // or cause a real PostgreSQL transaction error. No service/receipt/SQL-result mocks.
  let phase: 'normal' | 'hold' | 'fail' = 'normal';
  let entered: (() => void) | undefined, resume: Promise<void> | undefined;
  let finish: (() => void) | undefined;
  let instrumented: INestApplication | undefined;
  beforeAll(async () => {
    setup = fixturePool('s0_migrator'); appPool = fixturePool('s0_guest_app');
    await verifyIdentity(setup, 's0_migrator'); await verifyIdentity(appPool, 's0_guest_app');
    const { rows: [budget] } = await setup.query(`SELECT count(*)::int AS total,
      count(*) FILTER (WHERE created_at>clock_timestamp()-interval '60 seconds')::int AS recent FROM skillbot_s0.guest_sessions`);
    // Require a fresh disposable suite environment; never delete/reset existing rows.
    expect(budget.total).toBe(0); expect(budget.recent).toBe(0);
    app = await NestFactory.create(SessionTransportModule.forDisposableTest(options), { logger: false, bodyParser: false, abortOnError: false });
    await app.listen(0, '127.0.0.1'); port = (app.getHttpServer().address() as AddressInfo).port;
    expect(app.get(GuestSessionService)).toBeInstanceOf(GuestSessionService);
  });
  afterAll(async () => { finish?.(); await instrumented?.close(); await app?.close(); await Promise.all([setup?.end(), appPool?.end()]); });
  function call(method: string, path = '/current', headers: Record<string, string | undefined> = {}, body?: string, target = port, onHeaders?: () => void): Promise<Reply> {
    const actual: Record<string, string> = { Host: '127.0.0.1:5173', Origin: options.cookie.origin, 'X-SkillBot-Bootstrap': '1' };
    if (method === 'POST') actual['Content-Type'] = 'application/json';
    for (const [key, value] of Object.entries(headers)) { if (value === undefined) delete actual[key]; else actual[key] = value; }
    const payload = body ?? (method === 'POST' ? '{}' : '');
    if (payload) actual['Content-Length'] = String(Buffer.byteLength(payload));
    return new Promise((resolve, reject) => {
      const req = httpRequest({ host: '127.0.0.1', port: target, method, path: `/api/v1/guest-sessions${path}`, headers: actual }, res => {
        onHeaders?.();
        let text = ''; res.setEncoding('utf8'); res.on('data', chunk => { text += chunk; });
        res.on('end', () => resolve({ status: res.statusCode!, headers: res.headers, text }));
      });
      req.setTimeout(4000, () => req.destroy(new Error('bounded HTTP integration timeout')));
      req.on('error', reject); req.end(payload);
    });
  }
  const cookie = (token: string) => `skillbot_guest_dev=${token}`;
  const bearer = (reply: Reply) => {
    const header = reply.headers['set-cookie']?.[0];
    if (!header) throw new Error('Expected committed cookie');
    return header.split(';')[0]!.slice('skillbot_guest_dev='.length);
  };
  async function auth() {
    const session = await seedSession(setup);
    return { ...session, headers: { Cookie: cookie(session.token),
      'X-CSRF-Token': csrfProof(session.token, session.id, session.expiresAt, options.cookie.origin) } };
  }
  function noCookie(reply: Reply) {
    expect(reply.headers['set-cookie']).toBeUndefined(); expect(reply.headers['cache-control']).toBe('no-store');
    expect(reply.headers['access-control-allow-origin']).toBeUndefined(); expect(reply.headers.etag).toBeUndefined();
  }
  it('real bootstrap current rotate revoke preserve owner expiry and commit-backed cookie state', async () => {
    const created = await call('POST', ''); expect(created.status).toBe(201);
    const token = bearer(created); const digest = guestTokenDigest(token);
    const { rows: [before] } = await setup.query('SELECT id,expires_at,token_digest,revoked_at FROM skillbot_s0.guest_sessions WHERE token_digest=$1', [digest]);
    expect(before.revoked_at).toBeNull(); expect(JSON.parse(created.text)).toEqual({ active: true, expiresAt: before.expires_at.toISOString() });
    expect(created.text).not.toContain(token); expect(created.text).not.toContain(before.id);
    const current = await call('GET', '/current', { Cookie: cookie(token), 'If-None-Match': '*' });
    expect(current.status).toBe(200); noCookie(current);
    const proof = JSON.parse(current.text).csrfToken;
    const rotated = await call('POST', '/rotate', { Cookie: cookie(token), 'X-CSRF-Token': proof }); expect(rotated.status).toBe(200);
    const next = bearer(rotated); expect(next).not.toBe(token);
    const { rows: [after] } = await setup.query('SELECT id,expires_at FROM skillbot_s0.guest_sessions WHERE token_digest=$1', [guestTokenDigest(next)]);
    expect(after.id).toBe(before.id); expect(after.expires_at).toEqual(before.expires_at);
    const stale = await call('GET', '/current', { Cookie: cookie(token) }); expect(stale.status).toBe(401); noCookie(stale);
    const fresh = await call('GET', '/current', { Cookie: cookie(next) });
    const logout = await call('DELETE', '/current', { Cookie: cookie(next), 'X-CSRF-Token': JSON.parse(fresh.text).csrfToken });
    expect(logout.status).toBe(204); expect(logout.text).toBe(''); expect(logout.headers['set-cookie']?.[0]).toContain('Max-Age=0');
    expect((await setup.query('SELECT revoked_at IS NOT NULL AS revoked FROM skillbot_s0.guest_sessions WHERE id=$1', [before.id])).rows[0].revoked).toBe(true);
    const revoked = await call('GET', '/current', { Cookie: cookie(next) }); expect(revoked.status).toBe(401); noCookie(revoked);
  });
  it('real expired revoked unknown and no-cookie requests never recreate or clear credentials', async () => {
    const expired = await auth(), revoked = await auth();
    await setup.query('UPDATE skillbot_s0.guest_sessions SET expires_at=clock_timestamp() WHERE id=$1', [expired.id]);
    await setup.query('UPDATE skillbot_s0.guest_sessions SET revoked_at=clock_timestamp() WHERE id=$1', [revoked.id]);
    const before = (await setup.query('SELECT count(*)::int AS n FROM skillbot_s0.guest_sessions')).rows[0].n;
    for (const token of [expired.token, revoked.token, randomBytes(32).toString('base64url'), 'bad']) {
      for (const [method, path] of [['GET', '/current'], ['POST', '/rotate'], ['DELETE', '/current']]) {
        const result = await call(method!, path!, { Cookie: cookie(token), 'X-CSRF-Token': 'irrelevant-with-inactive-session' });
        expect(result.status).toBe(401); noCookie(result);
      }
    }
    const absent = await call('GET'); expect(absent.status).toBe(401); noCookie(absent);
    const empty = await call('DELETE'); expect(empty.status).toBe(204); noCookie(empty);
    expect((await setup.query('SELECT count(*)::int AS n FROM skillbot_s0.guest_sessions')).rows[0].n).toBe(before);
  });
  it('real auth Origin CSRF Host active-create and parser failures deny without DB mutation', async () => {
    const s = await auth();
    const before = (await setup.query('SELECT token_digest,revoked_at FROM skillbot_s0.guest_sessions WHERE id=$1', [s.id])).rows[0];
    const cases: [string, string, Record<string, string | undefined>, string | undefined, number][] = [
      ['POST', '', s.headers, undefined, 409],
      ['POST', '/rotate', { ...s.headers, Origin: 'http://localhost:5173' }, undefined, 403],
      ['POST', '/rotate', { ...s.headers, Host: 'evil.invalid' }, undefined, 403],
      ['POST', '/rotate', { ...s.headers, 'X-CSRF-Token': undefined }, undefined, 403],
      ['DELETE', '/current', { ...s.headers, 'X-CSRF-Token': 'bad' }, undefined, 403],
      ['DELETE', '/current', { Origin: undefined }, undefined, 403],
      ['POST', '/rotate', { ...s.headers, 'X-CSRF-Token': randomBytes(32).toString('base64url') }, undefined, 403],
      ['POST', '', { 'X-SkillBot-Bootstrap': undefined }, undefined, 403],
      ['POST', '', {}, '{"ownerId":"forbidden"}', 400],
      ['POST', '', { 'Content-Type': 'text/plain' }, undefined, 415],
      ['POST', '', {}, ' '.repeat(1025), 413],
      ['POST', '?token=forbidden', {}, undefined, 400],
    ];
    for (const [method, path, headers, body, expected] of cases) {
      const result = await call(method, path, headers, body); expect(result.status).toBe(expected); noCookie(result);
      expect(result.text).not.toContain(s.token); expect(result.text).not.toContain(s.id);
    }
    expect((await setup.query('SELECT token_digest,revoked_at FROM skillbot_s0.guest_sessions WHERE id=$1', [s.id])).rows[0]).toEqual(before);
  });
  it('real concurrent rotate and revoke have one winner with no stale Set-Cookie or resurrection', async () => {
    for (const pair of [['POST', 'POST'], ['POST', 'DELETE']] as const) {
      const s = await auth();
      const replies = await Promise.all(pair.map(method => call(method, method === 'POST' ? '/rotate' : '/current', s.headers)));
      expect(replies.filter(result => [200, 204].includes(result.status))).toHaveLength(1);
      const loser = replies.find(result => result.status === 401); expect(loser).toBeDefined(); noCookie(loser!);
      const old = await call('GET', '/current', { Cookie: cookie(s.token) }); expect(old.status).toBe(401); noCookie(old);
      const winner = replies.find(result => [200, 204].includes(result.status))!;
      if (winner.status === 200) expect((await call('GET', '/current', { Cookie: cookie(bearer(winner)) })).status).toBe(200);
      else expect((await setup.query('SELECT revoked_at IS NOT NULL AS revoked FROM skillbot_s0.guest_sessions WHERE id=$1', [s.id])).rows[0].revoked).toBe(true);
    }
  });
  it('real advisory lock contention returns bounded429 with no allocation or cookie', async () => {
    const blocker = await setup.connect();
    const before = (await setup.query('SELECT count(*)::int AS n FROM skillbot_s0.guest_sessions')).rows[0].n;
    try {
      await blocker.query('BEGIN'); await blocker.query('SELECT pg_advisory_xact_lock(150003)');
      const result = await call('POST', ''); expect(result.status).toBe(429); noCookie(result);
      expect(result.headers['retry-after']).toBe('1');
      expect((await setup.query('SELECT count(*)::int AS n FROM skillbot_s0.guest_sessions')).rows[0].n).toBe(before);
    } finally { await blocker.query('ROLLBACK'); blocker.release(); }
  });
  async function instrument() {
    const graph = SessionTransportModule.forDisposableTest(options);
    const c1 = graph.imports![0] as DynamicModule;
    c1.providers = c1.providers!.map(provider => typeof provider === 'object' && 'provide' in provider && provider.provide === DbService
      ? { provide: DbService, useValue: { acquire: async () => {
        const client = await appPool.connect(); let insertion = false;
        return { query: async (sql: string, values?: unknown[]) => {
          insertion ||= sql.includes('INSERT INTO skillbot_s0.guest_sessions');
          if (sql === 'COMMIT' && insertion) {
            if (phase === 'hold') { entered?.(); await resume; }
            if (phase === 'fail') await client.query('SELECT 1/0'); // actual PG abort, then actual repository rollback
          }
          return client.query(sql, values);
        }, release: (discard?: boolean) => client.release(discard) } as unknown as PoolClient;
      } } } : provider);
    instrumented = await NestFactory.create(graph, { logger: false, bodyParser: false });
    await instrumented.listen(0, '127.0.0.1'); return (instrumented.getHttpServer().address() as AddressInfo).port;
  }
  it('real COMMIT barrier withholds response until visible commit and SQL failure returns503 rollback', async () => {
    const target = await instrument(); let pending: Promise<Reply> | undefined;
    const before = (await setup.query('SELECT count(*)::int AS n FROM skillbot_s0.guest_sessions')).rows[0].n;
    const barrier = new Promise<void>(resolve => { entered = resolve; });
    resume = new Promise<void>(resolve => { finish = resolve; }); phase = 'hold';
    try {
      let settled = false, headersSeen = false;
      pending = call('POST', '', {}, undefined, target, () => { headersSeen = true; });
      void pending.then(() => { settled = true; }, () => { settled = true; });
      await Promise.race([barrier, new Promise((_, reject) => setTimeout(() => reject(new Error('commit barrier timeout')), 3000))]);
      expect(settled).toBe(false); expect(headersSeen).toBe(false); expect((await setup.query('SELECT count(*)::int AS n FROM skillbot_s0.guest_sessions')).rows[0].n).toBe(before);
      finish?.(); const result = await pending; expect(result.status).toBe(201);
      expect((await setup.query('SELECT count(*)::int AS n FROM skillbot_s0.guest_sessions WHERE token_digest=$1', [guestTokenDigest(bearer(result))])).rows[0].n).toBe(1);
      phase = 'fail'; const failed = await call('POST', '', {}, undefined, target); expect(failed.status).toBe(503); noCookie(failed);
      expect(failed.text).not.toMatch(/division|SQL|stack|token_digest/);
      expect((await setup.query('SELECT count(*)::int AS n FROM skillbot_s0.guest_sessions')).rows[0].n).toBe(before + 1);
    } finally { finish?.(); await pending; phase = 'normal'; await instrumented?.close(); instrumented = undefined; }
  }, 15000);
  it('aborted raw body allocates no row and does not poison the next authenticated connection', async () => {
    const before = (await setup.query('SELECT count(*)::int AS n FROM skillbot_s0.guest_sessions')).rows[0].n;
    await new Promise<void>((resolve, reject) => {
      const deliberate = new Error('intentional fixture abort');
      let settled = false, aborting = false, writing = false;
      let connected: (() => void) | undefined;
      const req = httpRequest({ host: '127.0.0.1', port, agent: false, method: 'POST', path: '/api/v1/guest-sessions',
        headers: { Host: '127.0.0.1:5173', Origin: options.cookie.origin, 'Content-Type': 'application/json',
          'X-SkillBot-Bootstrap': '1', 'Content-Length': '100' } });
      const timer = setTimeout(() => { req.destroy(); complete(new Error('abort fixture timeout')); }, 2000);
      function complete(error?: Error) {
        if (settled) return;
        settled = true; clearTimeout(timer);
        if (connected) req.socket?.removeListener('connect', connected);
        req.removeListener('socket', onSocket);
        // Keep the error handler until close: destroy/timeout may emit asynchronously.
        if (error) reject(error); else resolve();
      }
      function onError(error: Error) {
        if (!aborting || error !== deliberate) complete(new Error('abort fixture unexpected request error'));
        // The deliberate error is expected; wait for terminal close before success.
      }
      function onClose() {
        complete(aborting ? undefined : new Error('abort fixture closed before partial write'));
        req.removeListener('error', onError); req.removeListener('close', onClose);
      }
      function writePartial() {
        if (settled || writing) return;
        writing = true;
        req.write('{', error => {
          if (settled) return;
          if (error) { req.destroy(); complete(new Error('abort fixture partial write failed')); return; }
          aborting = true; req.destroy(deliberate);
        });
      }
      function onSocket(socket: import('node:net').Socket) {
        if (socket.connecting) { connected = writePartial; socket.once('connect', connected); }
        else writePartial();
      }
      req.on('error', onError); req.once('close', onClose); req.once('socket', onSocket);
    });
    const s = await auth(); const current = await call('GET', '/current', s.headers); expect(current.status).toBe(200); noCookie(current);
    expect((await setup.query('SELECT count(*)::int AS n FROM skillbot_s0.guest_sessions')).rows[0].n).toBe(before + 1);
  });
});
