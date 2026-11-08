import 'reflect-metadata';
import { Module, type DynamicModule, type INestApplication } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { request as httpRequest } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { DbService } from '../db/db.service';
import { GuestSessionService, CommittedGuestRevocation, CommittedGuestSession } from '../guest-sessions/guest-session.service';
import { GuestCookiePolicy } from '../guest-sessions/guest-cookie.policy';
import { GuestSessionLimitedError, type GuestSessionOptions } from '../guest-sessions/guest-session.types';
import { csrfProof } from '../authorization/csrf-proof';
import { SessionTransportModule } from './session-transport.module';

// Source-only test composition. Real C3 global guard/filter/controller + C2 guard;
// fake committed C1 receipts, no DB or production registration. NOT SQL/lock proof.
const origin = 'http://127.0.0.1:5173';
const options: GuestSessionOptions = { profile: 'disposable-test', ttlSeconds: 60,
  cookie: { profile: 'loopback-http', origin, apiBindHost: '127.0.0.1' } };
const cookiePolicy = new GuestCookiePolicy(options);
const token = Buffer.alloc(32, 1).toString('base64url'), next = Buffer.alloc(32, 2).toString('base64url');
const record = { ownerId: '10000000-0000-4000-8000-000000000001',
  checkedAt: new Date('2030-01-01T00:00:00Z'), expiresAt: new Date('2030-01-01T00:01:00Z') };
const proof = csrfProof(token, record.ownerId, record.expiresAt.toISOString(), origin);
const csrfNext = csrfProof(next, record.ownerId, record.expiresAt.toISOString(), origin);
let active: string | null, revoked: boolean, expired: boolean;
let mode: 'ok' | 'limited' | 'storage' | 'race';
const sessions = {
  resolve: vi.fn(async (value: unknown) => !revoked && !expired && value === active ? record : null),
  create: vi.fn(async () => {
    if (mode === 'limited') throw new GuestSessionLimitedError(2);
    if (mode === 'storage') throw new Error(`SYNTHETIC_STORAGE_SECRET_${token}`);
    active = token; revoked = false; expired = false;
    return new CommittedGuestSession(record, cookiePolicy.issueAfterCommit(token, record.expiresAt, record.checkedAt));
  }),
  rotate: vi.fn(async () => {
    if (mode === 'race') return null;
    if (mode === 'storage') throw new Error('SYNTHETIC_SQL_SECRET');
    active = next;
    return new CommittedGuestSession(record, cookiePolicy.issueAfterCommit(next, record.expiresAt, record.checkedAt));
  }),
  revoke: vi.fn(async () => {
    if (mode === 'race') return null;
    if (mode === 'storage') throw new Error('SYNTHETIC_SQL_SECRET');
    revoked = true;
    return new CommittedGuestRevocation(cookiePolicy.clearAfterCommittedRevoke());
  }),
};
const transport = SessionTransportModule.forDisposableTest(options);
const c1 = transport.imports![0] as DynamicModule;
c1.providers = c1.providers!.map(provider => {
  if (typeof provider === 'object' && 'provide' in provider && provider.provide === GuestSessionService) return { provide: GuestSessionService, useValue: sessions };
  if (typeof provider === 'object' && 'provide' in provider && provider.provide === DbService) return {
    provide: DbService, useValue: { acquire: () => { throw new Error('DB FORBIDDEN IN HTTP FIXTURE'); } },
  };
  return provider;
});
@Module({ imports: [transport] })
class TestApplication {}

describe('C3 disconnected Nest transport HTTP source — NOT RUN', () => {
  let app: INestApplication, port: number;
  beforeAll(async () => {
    app = await NestFactory.create(TestApplication, { logger: false, bodyParser: false });
    await app.listen(0, '127.0.0.1'); port = (app.getHttpServer().address() as AddressInfo).port;
  });
  beforeEach(() => { active = token; revoked = false; expired = false; mode = 'ok'; vi.clearAllMocks(); });
  afterAll(async () => { await app?.close(); });
  function call(method: string, path = '/current', overrides: Record<string, string | undefined> = {}, body?: string) {
    const headers: Record<string, string> = { Host: '127.0.0.1:5173', Origin: origin,
      Cookie: `skillbot_guest_dev=${token}`, 'X-CSRF-Token': proof, 'X-SkillBot-Bootstrap': '1' };
    if (method === 'POST') headers['Content-Type'] = 'application/json';
    for (const [key, value] of Object.entries(overrides)) { if (value === undefined) delete headers[key]; else headers[key] = value; }
    const payload = body ?? (method === 'POST' ? '{}' : '');
    if (payload) headers['Content-Length'] = String(Buffer.byteLength(payload));
    return new Promise<{ status: number; headers: import('node:http').IncomingHttpHeaders; text: string }>((resolve, reject) => {
      const req = httpRequest({ host: '127.0.0.1', port, method, path: `/api/v1/guest-sessions${path}`, headers }, res => {
        let text = ''; res.setEncoding('utf8'); res.on('data', chunk => { text += chunk; });
        res.on('end', () => resolve({ status: res.statusCode!, headers: res.headers, text }));
      });
      req.on('error', reject); req.end(payload);
    });
  }
  it('create201/current200/rotate200/revoke204 emit only allowlisted payload/cookie effects', async () => {
    active = null;
    const created = await call('POST', '', { Cookie: undefined });
    expect(created.status).toBe(201); expect(created.headers['set-cookie']).toHaveLength(1);
    expect(JSON.parse(created.text)).toEqual({ active: true, expiresAt: record.expiresAt.toISOString() });
    const current = await call('GET'); expect(current.status).toBe(200);
    expect(JSON.parse(current.text)).toEqual({ active: true, expiresAt: record.expiresAt.toISOString(), csrfToken: proof });
    expect(current.headers['set-cookie']).toBeUndefined(); expect(current.headers.etag).toBeUndefined();
    const conditional = await call('GET', '/current', { 'If-None-Match': '*', 'If-Modified-Since': 'Tue, 01 Jan 2030 00:00:00 GMT' });
    expect(conditional.status).toBe(200); expect(conditional.headers.etag).toBeUndefined();
    expect(JSON.parse(conditional.text).csrfToken).toBe(proof);
    const rotated = await call('POST', '/rotate'); expect(rotated.status).toBe(200);
    expect(rotated.headers['set-cookie']?.[0]).toContain(next);
    expect(rotated.text).not.toContain(next); expect(rotated.text).not.toContain(record.ownerId);
    const staleCurrent = await call('GET'); expect(staleCurrent.status).toBe(401); expect(staleCurrent.headers['set-cookie']).toBeUndefined();
    const stale = await call('DELETE'); expect(stale.status).toBe(401); expect(stale.headers['set-cookie']).toBeUndefined();
    const deleted = await call('DELETE', '/current', { Cookie: `skillbot_guest_dev=${next}`, 'X-CSRF-Token': csrfNext });
    expect(deleted.status).toBe(204); expect(deleted.text).toBe('');
    expect(deleted.headers['set-cookie']?.[0]).toContain('Max-Age=0');
  });
  it.each(['expired', 'revoked', 'unknown', 'missing', 'malformed'])('current %s401 never creates/clears cookie or exposes CSRF', async state => {
    expired = state === 'expired'; revoked = state === 'revoked';
    const cookie = state === 'missing' ? undefined : state === 'unknown' ? `skillbot_guest_dev=${next}` : state === 'malformed' ? 'skillbot_guest_dev=bad' : `skillbot_guest_dev=${token}`;
    const result = await call('GET', '/current', { Cookie: cookie });
    expect(result.status).toBe(401); expect(result.headers['set-cookie']).toBeUndefined();
    expect(result.text).not.toContain(proof); expect(result.headers['cache-control']).toBe('no-store');
    expect(sessions.create).not.toHaveBeenCalled();
  });
  it('active create409; stale-cookie bootstrap may replace only after deliberate create', async () => {
    const conflict = await call('POST', ''); expect(conflict.status).toBe(409); expect(conflict.headers['set-cookie']).toBeUndefined();
    expect(sessions.create).not.toHaveBeenCalled(); expired = true;
    expect((await call('POST', '')).status).toBe(201);
  });
  it('no-cookie DELETE204 requires Origin and never clears; malformed cookie is401', async () => {
    const none = await call('DELETE', '/current', { Cookie: undefined, 'X-CSRF-Token': undefined });
    expect(none.status).toBe(204); expect(none.headers['set-cookie']).toBeUndefined(); expect(sessions.revoke).not.toHaveBeenCalled();
    expect((await call('DELETE', '/current', { Cookie: undefined, Origin: undefined })).status).toBe(403);
    expect((await call('DELETE', '/current', { Cookie: 'skillbot_guest_dev=bad' })).status).toBe(401);
  });
  it.each(['POST', 'DELETE'])('wrong/missing/foreign CSRF on %s does not mutate', async method => {
    for (const value of [undefined, 'bad', csrfNext]) {
      const result = await call(method, method === 'POST' ? '/rotate' : '/current', { 'X-CSRF-Token': value });
      expect(result.status).toBe(403); expect(result.headers['set-cookie']).toBeUndefined();
    }
    expect(sessions.rotate).not.toHaveBeenCalled(); expect(sessions.revoke).not.toHaveBeenCalled();
  });
  it('Origin/bootstrap/body/query reject before C1 mutation', async () => {
    active = null;
    expect((await call('POST', '', { Origin: 'http://localhost:5173' })).status).toBe(403);
    expect((await call('POST', '', { 'X-SkillBot-Bootstrap': undefined })).status).toBe(403);
    expect((await call('POST', '', {}, '{"ownerId":"x"}')).status).toBe(400);
    expect((await call('POST', '', { 'Content-Type': 'text/plain' })).status).toBe(415);
    expect((await call('POST', '', {}, ' '.repeat(1025))).status).toBe(413);
    expect((await call('POST', '?token=bad')).status).toBe(400);
    expect(sessions.create).not.toHaveBeenCalled();
  });
  it('C1 capacity429/DB503/stale mutation401 never send cookie or secret; no CORS/cache grant', async () => {
    active = null; mode = 'limited';
    const limited = await call('POST', ''); expect(limited.status).toBe(429); expect(limited.headers['retry-after']).toBe('2');
    mode = 'storage'; const failed = await call('POST', ''); expect(failed.status).toBe(503);
    expect(failed.text).not.toContain('SYNTHETIC'); expect(failed.text).not.toContain(token);
    active = token; mode = 'race';
    for (const result of [limited, failed, await call('POST', '/rotate'), await call('DELETE')]) {
      expect([429, 503, 401]).toContain(result.status); expect(result.headers['set-cookie']).toBeUndefined();
      expect(result.headers['cache-control']).toBe('no-store'); expect(result.headers['access-control-allow-origin']).toBeUndefined();
    }
  });
  it.each(['HEAD', 'OPTIONS'])('%s never creates, returns session body or issues cookie', async method => {
    const result = await call(method); expect([404, 405]).toContain(result.status);
    expect(result.headers['set-cookie']).toBeUndefined(); expect(result.text).not.toContain(proof);
    expect(sessions.create).not.toHaveBeenCalled();
  });
});
