import 'reflect-metadata';
import {
  BadRequestException, Body, Controller, Delete, Get, HttpCode, Inject, Module, Param, Patch, Post, Put, Req,
  type DynamicModule, type INestApplication,
} from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { request as httpRequest, type IncomingMessage } from 'node:http';
import type { AddressInfo } from 'node:net';
import type { PoolClient } from 'pg';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { DbService } from '../db/db.service';
import { guestTokenDigest } from '../guest-sessions/guest-token';
import type { GuestSessionOptions } from '../guest-sessions/guest-session.types';
import { requestContext } from './authorization-context';
import { AuthorizedResourceService } from './authorized-resource.service';
import { csrfProof } from './csrf-proof';
import type { PrivateResource } from './owned-resource.repository';
import { PrivateAuthorizationModule } from './private-authorization.module';
import type { PrivateRequest } from './private-request.guard';

// Test-only controller + controlled DB adapter. No real DB/clock/CI flags.
const origin = 'http://127.0.0.1:5173';
const a = Buffer.alloc(32, 1).toString('base64url'), b = Buffer.alloc(32, 2).toString('base64url');
const ownerA = '10000000-0000-4000-8000-000000000001', ownerB = '10000000-0000-4000-8000-000000000002';
const ownedId = '10000000-0000-4000-8000-000000000003', unknownId = '10000000-0000-4000-8000-000000000004';
const epoch = Date.parse('2030-01-01T00:00:00Z');
const expiry = new Date(epoch + 60000);
const options: GuestSessionOptions = { profile: 'disposable-test', ttlSeconds: 60,
  cookie: { profile: 'loopback-http', origin, apiBindHost: '127.0.0.1' } };
const proofs = { a: csrfProof(a, ownerA, expiry.toISOString(), origin), b: csrfProof(b, ownerB, expiry.toISOString(), origin) };
let clock = epoch, revoked = false, failAfterGuard: 'expired' | 'revoked' | undefined;
const queries: string[] = [];
let handlerEntries = 0;
const query = async (sql: string, values?: unknown[]) => {
  queries.push(sql);
  if (sql.includes('guest_sessions')) {
    const digest = values?.[0];
    const owner = Buffer.isBuffer(digest) && digest.equals(guestTokenDigest(a)) ? ownerA
      : Buffer.isBuffer(digest) && digest.equals(guestTokenDigest(b)) ? ownerB : undefined;
    // Actual C1 resolver runs first; expire/revoke only at transaction lock thereafter.
    if (sql.includes('FOR UPDATE') && failAfterGuard) {
      if (failAfterGuard === 'expired') clock = expiry.getTime(); else revoked = true;
      failAfterGuard = undefined;
    }
    const active = Boolean(owner) && !revoked && clock < expiry.getTime();
    const found = sql.includes('FOR UPDATE') ? Boolean(owner) : active;
    return { rowCount: found ? 1 : 0, rows: found ? [{ id: owner, expires_at: expiry, checked_at: new Date(clock) }] : [] };
  }
  if (sql.includes('FROM skillbot_s0.journeys') || sql.includes('JOIN skillbot_s0.journeys')) {
    const owned = values?.[0] === ownedId && values?.[1] === ownerA &&
      (values.length === 2 || values.slice(2).every(id => id === ownedId));
    return { rows: [], rowCount: owned ? 1 : 0 };
  }
  return { rows: [], rowCount: 0 };
};
const fakeDb = { acquire: async () => ({ query, release: () => undefined } as unknown as PoolClient) };

@Controller('__private_probe')
class SyntheticPrivateController {
  constructor(@Inject(AuthorizedResourceService) private readonly access: AuthorizedResourceService) {}
  private resource(kind: string, id: string): PrivateResource {
    switch (kind) {
      case 'journey': return { kind, id };
      case 'consent': return { kind, id, journeyId: ownedId };
      case 'attempt': return { kind, id, journeyId: ownedId };
      case 'evidence': return { kind, id, attemptId: ownedId, journeyId: ownedId };
      default: return { kind: 'journey', id: unknownId };
    }
  }
  @Get(':kind/:id')
  read(@Req() request: PrivateRequest, @Param('kind') kind: string, @Param('id') id: string) {
    handlerEntries++;
    return this.access.execute(requestContext(request), { kind: 'inspect', resource: this.resource(kind, id) });
  }
  @Post(':kind/:id') @HttpCode(200)
  async mutate(@Req() request: PrivateRequest, @Param('kind') kind: string, @Param('id') id: string, @Body() body: unknown) {
    handlerEntries++;
    if (!body || typeof body !== 'object' || Object.keys(body).length !== 0) throw new BadRequestException('Invalid probe body');
    // C2 authorizes a write checkpoint only. No synthetic arbitrary SQL/mutation escape.
    return this.access.execute(requestContext(request), { kind: 'write-check', resource: this.resource(kind, id) });
  }
  @Put(':kind/:id')
  put(@Req() r: PrivateRequest, @Param('kind') k: string, @Param('id') id: string, @Body() body: unknown) { return this.mutate(r, k, id, body); }
  @Patch(':kind/:id')
  patch(@Req() r: PrivateRequest, @Param('kind') k: string, @Param('id') id: string, @Body() body: unknown) { return this.mutate(r, k, id, body); }
  @Delete(':kind/:id')
  remove(@Req() r: PrivateRequest, @Param('kind') k: string, @Param('id') id: string, @Body() body: unknown) { return this.mutate(r, k, id, body); }
}

// Exercise the REAL module imports/providers and APP_GUARD registration. Only replace
// the C1 DbService provider in the returned test-local dynamic graph, without invoking
// its production CI-target factory or manually constructing/installing a guard.
const authorization = PrivateAuthorizationModule.forDisposableTest(options);
const sessions = authorization.imports![0] as DynamicModule;
sessions.providers = sessions.providers!.map(provider =>
  typeof provider === 'object' && 'provide' in provider && provider.provide === DbService
    ? { provide: DbService, useValue: fakeDb } : provider);
@Module({ imports: [authorization], controllers: [SyntheticPrivateController] })
class SyntheticApplication {}

describe('C2 actual Nest DI/APP_GUARD with controlled C1 DB fixture — NOT real PostgreSQL', () => {
  let app: INestApplication, port: number;
  // C2 403 root cause UNKNOWN until runtime request/predicate evidence exists.
  // Retain only an allowlisted projection of headers actually received before guards.
  const envelopes: Array<{ names: string[]; host: string[]; origin: string[]; site: string[] }> = [];
  function envelope(request: IncomingMessage) {
    const names: string[] = [], host: string[] = [], origins: string[] = [], site: string[] = [];
    for (let i = 0; i < request.rawHeaders.length; i += 2) {
      const name = request.rawHeaders[i]!.toLowerCase(), value = request.rawHeaders[i + 1];
      names.push(['host', 'origin', 'sec-fetch-site', 'cookie', 'x-csrf-token', 'content-type',
        'content-length', 'connection', 'transfer-encoding', 'forwarded'].includes(name) ? name : '[OTHER]');
      if (name === 'host') host.push(value === '127.0.0.1:3000' ? value : '[UNEXPECTED]');
      if (name === 'origin') origins.push(value === origin ? value : '[UNEXPECTED]');
      if (name === 'sec-fetch-site') site.push(value === 'same-origin' ? value : '[UNEXPECTED]');
    }
    return { names, host, origin: origins, site };
  }
  beforeAll(async () => {
    app = await NestFactory.create(SyntheticApplication, { logger: false, abortOnError: false });
    app.use((request: IncomingMessage, _response: unknown, next: () => void) => {
      envelopes.push(envelope(request)); next();
    });
    await app.listen(0, '127.0.0.1');
    port = (app.getHttpServer().address() as AddressInfo).port;
  });
  beforeEach(() => { clock = epoch; revoked = false; failAfterGuard = undefined; queries.length = 0; handlerEntries = 0; envelopes.length = 0; });
  afterEach(context => {
    if (context.task.result?.state === 'fail') console.error('C2 safe received envelope only:', JSON.stringify(envelopes));
  });
  afterAll(async () => { await app?.close(); });
  async function call(kind: string, id: string, token = a, proof = proofs.a, method = 'GET', body = '{}') {
    const payload = method === 'GET' ? '' : body;
    return new Promise<Response>((resolve, reject) => {
      const req = httpRequest({ host: '127.0.0.1', port, agent: false, method, path: `/__private_probe/${kind}/${id}`,
        headers: { Host: '127.0.0.1:3000', Origin: origin, 'Sec-Fetch-Site': 'same-origin',
          Cookie: `skillbot_guest_dev=${token}`, 'X-CSRF-Token': proof, 'Content-Type': 'application/json',
          ...(method === 'GET' ? {} : { 'Content-Length': String(Buffer.byteLength(payload)) }) } }, res => {
        const chunks: Buffer[] = [];
        res.on('data', (chunk: Buffer) => { chunks.push(chunk); });
        res.once('error', () => reject(new Error('C2 fixture response error')));
        res.once('aborted', () => reject(new Error('C2 fixture response aborted')));
        res.once('end', () => {
          try {
            const headers = new Headers();
            for (let i = 0; i < res.rawHeaders.length; i += 2) headers.append(res.rawHeaders[i]!, res.rawHeaders[i + 1]!);
            resolve(new Response(Buffer.concat(chunks).toString('utf8'), { status: res.statusCode!, headers }));
          } catch { reject(new Error('C2 fixture response conversion failed')); }
        });
      });
      req.once('error', () => reject(new Error('C2 fixture request error')));
      req.end(payload);
    });
  }
  it.each(['journey', 'consent', 'attempt', 'evidence'])('owner inspect succeeds; foreign/unknown %s exact404', async kind => {
    expect((await call(kind, ownedId)).status).toBe(200);
    const foreign = await call(kind, ownedId, b, proofs.b), missing = await call(kind, unknownId, b, proofs.b);
    expect(foreign.status).toBe(404); expect(missing.status).toBe(404);
    expect(await foreign.json()).toEqual(await missing.json());
    expect(foreign.headers.get('cache-control')).toBe('no-store');
    expect(foreign.headers.get('set-cookie')).toBeNull();
  });
  it.each(['POST', 'PUT', 'PATCH', 'DELETE'])('APP_GUARD and DI enforce %s checkpoint without mutation API', async method => {
    expect((await call('journey', ownedId, a, proofs.a, method)).status).toBe(200);
    expect((await call('journey', ownedId, b, proofs.b, method)).status).toBe(404);
    expect((await call('journey', ownedId, a, '', method)).status).toBe(403);
    expect((await call('journey', ownedId, a, proofs.b, method)).status).toBe(403);
    expect(queries.some(sql => /^(UPDATE|INSERT|DELETE)\b/.test(sql.trim()))).toBe(false);
  });
  it.each(['expired', 'revoked'] as const)('%s cookie denied by real C1 resolver before handler/owner query', async state => {
    if (state === 'expired') clock = expiry.getTime(); else revoked = true;
    const response = await call('journey', ownedId, a, proofs.a, 'POST');
    expect(response.status).toBe(401); expect(handlerEntries).toBe(0);
    expect(queries.some(sql => sql.includes('FROM skillbot_s0.journeys'))).toBe(false);
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(response.headers.get('set-cookie')).toBeNull();
  });
  it.each(['expired', 'revoked'] as const)('%s AFTER guard fails transactional active check, no owner operation/commit', async state => {
    failAfterGuard = state;
    const response = await call('journey', ownedId, a, proofs.a, 'POST');
    expect(response.status).toBe(401); expect(handlerEntries).toBe(1);
    expect(queries.some(sql => sql.includes('FROM skillbot_s0.journeys'))).toBe(false);
    const lock = queries.findIndex(sql => sql.includes('FOR UPDATE'));
    expect(lock).toBeGreaterThan(-1);
    expect(queries.slice(lock).some(sql => sql === 'COMMIT')).toBe(false);
    expect(queries.at(-1)).toBe('ROLLBACK');
  });
  it('rejects caller owner/body and unknown session; no auth headers leak', async () => {
    expect((await call('journey', ownedId, a, proofs.a, 'POST', JSON.stringify({ ownerId: ownerA }))).status).toBe(400);
    handlerEntries = 0;
    const response = await call('journey', ownedId, Buffer.alloc(32, 3).toString('base64url'));
    expect(response.status).toBe(401); expect(handlerEntries).toBe(0);
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(response.headers.get('set-cookie')).toBeNull();
    expect(response.headers.get('access-control-allow-origin')).toBeNull();
    expect(await response.text()).not.toContain(ownerA);
  });
});
