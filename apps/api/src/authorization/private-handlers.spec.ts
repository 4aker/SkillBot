import 'reflect-metadata';
import {
  BadRequestException, Body, Controller, Delete, Get, HttpCode, Module, Param, Patch, Post, Put, Req,
} from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { INestApplication } from '@nestjs/common';
import type { AddressInfo } from 'node:net';
import type { PoolClient } from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { DbService } from '../db/db.service';
import { GuestCookiePolicy } from '../guest-sessions/guest-cookie.policy';
import type { GuestSessionService } from '../guest-sessions/guest-session.service';
import type { GuestSessionOptions } from '../guest-sessions/guest-session.types';
import { requestContext } from './authorization-context';
import { AuthorizedResourceService } from './authorized-resource.service';
import { csrfProof } from './csrf-proof';
import { OwnedResourceRepository, type PrivateResource } from './owned-resource.repository';
import { PrivateRequestGuard, type PrivateRequest } from './private-request.guard';

// This controller exists ONLY in this spec's test composition. No exported test module,
// AppModule route, domain behavior or disposable-domain grants are introduced.
const origin = 'http://127.0.0.1:5173';
const a = Buffer.alloc(32, 1).toString('base64url'), b = Buffer.alloc(32, 2).toString('base64url');
const ownerA = '10000000-0000-4000-8000-000000000001', ownerB = '10000000-0000-4000-8000-000000000002';
const ownedId = '10000000-0000-4000-8000-000000000003', unknownId = '10000000-0000-4000-8000-000000000004';
const expiry = new Date('2026-11-06T01:00:00Z');
const options: GuestSessionOptions = { profile: 'disposable-test', ttlSeconds: 60,
  cookie: { profile: 'loopback-http', origin, apiBindHost: '127.0.0.1' } };
const proofs = { a: csrfProof(a, ownerA, expiry.toISOString(), origin), b: csrfProof(b, ownerB, expiry.toISOString(), origin) };
let writes = 0;
const query = async (sql: string, values?: unknown[]) => {
  if (sql.includes('guest_sessions')) return { rows: [], rowCount: 1 };
  if ((sql.startsWith('SELECT') && sql.includes('JOIN')) || sql.includes('FROM skillbot_s0.journeys')) {
    return { rows: [], rowCount: values?.[0] === ownedId && values?.[1] === ownerA &&
      (values?.length === 2 || values?.slice(2).every(id => id === ownedId)) ? 1 : 0 };
  }
  if (sql.startsWith('UPDATE synthetic')) writes++;
  return { rows: [], rowCount: 1 };
};
const access = new AuthorizedResourceService({ acquire: async () => ({ query, release: () => undefined } as unknown as PoolClient) } as unknown as DbService,
  new OwnedResourceRepository());

@Controller('__private_probe')
class SyntheticPrivateController {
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
    return access.access(requestContext(request), this.resource(kind, id), 'read', async () => ({ synthetic: true }));
  }
  @Post(':kind/:id')
  @HttpCode(200)
  async mutate(@Req() request: PrivateRequest, @Param('kind') kind: string, @Param('id') id: string, @Body() body: unknown) {
    if (!body || typeof body !== 'object' || Object.keys(body).length !== 0) throw new BadRequestException('Invalid probe body');
    return access.access(requestContext(request), this.resource(kind, id), 'write', async tx => {
      await tx.query('UPDATE synthetic SET marker=$1 WHERE id=$2', ['synthetic', id]);
      return { synthetic: true };
    });
  }
  @Put(':kind/:id')
  put(@Req() r: PrivateRequest, @Param('kind') k: string, @Param('id') id: string, @Body() body: unknown) {
    return this.mutate(r, k, id, body);
  }
  @Patch(':kind/:id')
  patch(@Req() r: PrivateRequest, @Param('kind') k: string, @Param('id') id: string, @Body() body: unknown) {
    return this.mutate(r, k, id, body);
  }
  @Delete(':kind/:id')
  remove(@Req() r: PrivateRequest, @Param('kind') k: string, @Param('id') id: string, @Body() body: unknown) {
    return this.mutate(r, k, id, body);
  }
}
@Module({ controllers: [SyntheticPrivateController] })
class SyntheticApplication {}

describe('C2 private HTTP synthetic probes — no production routes/real DB', () => {
  let app: INestApplication, base: string;
  beforeAll(async () => {
    const resolve = async (token: unknown) => token === a || token === b
      ? { ownerId: token === a ? ownerA : ownerB, expiresAt: expiry, checkedAt: new Date() } : null;
    app = await NestFactory.create(SyntheticApplication, { logger: false });
    app.useGlobalGuards(new PrivateRequestGuard({ resolve } as unknown as GuestSessionService, new GuestCookiePolicy(options), options));
    await app.listen(0, '127.0.0.1');
    base = `http://127.0.0.1:${(app.getHttpServer().address() as AddressInfo).port}`;
  });
  afterAll(async () => { await app?.close(); });
  async function call(kind: string, id: string, token = a, proof = proofs.a, method = 'GET', body = '{}') {
    return fetch(`${base}/__private_probe/${kind}/${id}`, { method,
      headers: { Host: '127.0.0.1:3000', Origin: origin, Cookie: `skillbot_guest_dev=${token}`,
        'X-CSRF-Token': proof, 'Content-Type': 'application/json' },
      ...(method === 'GET' ? {} : { body }),
    });
  }
  it.each(['journey', 'consent', 'attempt', 'evidence'])('owner can read, foreign/copied and unknown %s IDs have identical404', async kind => {
    expect((await call(kind, ownedId)).status).toBe(200);
    const foreign = await call(kind, ownedId, b, proofs.b);
    const missing = await call(kind, unknownId, b, proofs.b);
    expect(foreign.status).toBe(404); expect(missing.status).toBe(404);
    expect(await foreign.json()).toEqual(await missing.json());
    expect(foreign.headers.get('cache-control')).toBe('no-store');
    expect(foreign.headers.get('set-cookie')).toBeNull();
  });
  it.each(['PUT', 'PATCH', 'DELETE'])('foreign/cookie-only %s requests cannot write', async method => {
    const before = writes;
    expect((await call('journey', ownedId, b, proofs.b, method)).status).toBe(404);
    expect((await call('journey', ownedId, a, '', method)).status).toBe(403);
    expect(writes).toBe(before);
  });
  it('trusted write works, cookie-only/foreign proof/identity body cannot mutate', async () => {
    const before = writes;
    expect((await call('journey', ownedId, a, proofs.a, 'POST')).status).toBe(200);
    expect(writes).toBe(before + 1);
    expect((await call('journey', ownedId, a, '', 'POST')).status).toBe(403);
    expect((await call('journey', ownedId, a, proofs.b, 'POST')).status).toBe(403);
    expect((await call('journey', ownedId, b, proofs.b, 'POST')).status).toBe(404);
    expect((await call('journey', ownedId, a, proofs.a, 'POST', JSON.stringify({ ownerId: ownerA }))).status).toBe(400);
    expect(writes).toBe(before + 1);
  });
  it('unknown credential401 never discloses private response or creates/replaces cookie', async () => {
    const response = await call('journey', ownedId, Buffer.alloc(32, 3).toString('base64url'));
    expect(response.status).toBe(401);
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(response.headers.get('set-cookie')).toBeNull();
    expect(response.headers.get('access-control-allow-origin')).toBeNull();
    expect(await response.text()).not.toContain(ownerA);
  });
});
