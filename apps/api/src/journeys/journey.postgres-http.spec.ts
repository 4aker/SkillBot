import 'reflect-metadata';
import type { INestApplication } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { Pool, type PoolClient } from 'pg';
import type { DbService } from '../db/db.service';
import { SyntheticFixtureResolver } from '../fixtures/synthetic-fixture.resolver';
import { request as httpRequest, type IncomingMessage } from 'node:http';
import type { AddressInfo } from 'node:net';
import { randomBytes, randomUUID } from 'node:crypto';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { CreateJourneyRequestSchema, ErrorResponseSchema, ResolvedJourneyResponseSchema } from '@skillbot/contracts';
import { issueContext, requestContext } from '../authorization/authorization-context';
import { csrfProof } from '../authorization/csrf-proof';
import { guestTokenDigest } from '../guest-sessions/guest-token';
import type { GuestSessionOptions } from '../guest-sessions/guest-session.types';
import { JourneyTestModule } from './journey-test.module';
import { JourneyRepository } from './journey.repository';

// SOURCE ONLY. Requires a NEW explicit disposable PG17 execution/role-grant review.
// No grants/migrations/role creation/reset/DELETE in this fixture. Never local dev DB.
const enabled = process.env.D1_JOURNEY_TEST === 'DISPOSABLE_CI';
if (enabled && (process.env.CI !== 'true' || process.env.GITHUB_ACTIONS !== 'true' ||
  process.env.PGHOST !== '127.0.0.1' || process.env.PGPORT !== '5432' || process.env.PGDATABASE !== 'skillbot_s0_ci' ||
  process.env.PGUSER !== 's0_guest_app' || process.env.PGPASSWORD !== 's0_guest_app_fixture_only')) {
  throw new Error('D1 PostgreSQL tests require separately approved disposable CI identity');
}
const origin = 'http://127.0.0.1:5173';
const options: GuestSessionOptions = { profile: 'disposable-test', ttlSeconds: 60,
  cookie: { profile: 'loopback-http', origin, apiBindHost: '127.0.0.1' } };

describe.skipIf(!enabled)('D1 actual PostgreSQL17 + Nest two-guest routes — NOT RUN', () => {
  let app: INestApplication, port: number, setup: Pool;
  // Rejected D1 403 predicate remains UNKNOWN until actual request evidence is observed.
  // Do not retain guest token/proof/body/SQL; only project safe received envelope data.
  const envelopes: Array<{ names: string[]; host: string[]; origin: string[]; site: string[] }> = [];
  function envelope(request: IncomingMessage) {
    const names: string[] = [], host: string[] = [], origins: string[] = [], site: string[] = [];
    for (let i = 0; i < request.rawHeaders.length; i += 2) {
      const name = request.rawHeaders[i]!.toLowerCase(), value = request.rawHeaders[i + 1];
      names.push(name.startsWith('x-forwarded-') ? '[FORWARDED]' :
        ['host', 'origin', 'sec-fetch-site', 'cookie', 'x-csrf-token', 'content-type', 'content-length',
          'connection', 'transfer-encoding', 'forwarded', 'if-none-match', 'x-http-method-override'].includes(name) ? name : '[OTHER]');
      if (name === 'host') host.push(value === '127.0.0.1:3000' ? value : '[UNEXPECTED]');
      if (name === 'origin') origins.push(value === origin ? value : '[UNEXPECTED]');
      if (name === 'sec-fetch-site') site.push(value === 'same-origin' ? value : '[UNEXPECTED]');
    }
    return { names, host, origin: origins, site };
  }
  const guests: { owner: string; token: string; expires: string }[] = [];
  const requestA = { entryPath: 'A', intent: 'Summarize meeting notes' } as const;
  const requestB = { entryPath: 'B', knownSkill: { kind: 'URL', value: 'https://fixtures.skillbot.invalid/meeting-notes' } } as const;
  beforeAll(async () => {
    setup = new Pool({ host: '127.0.0.1', port: 5432, database: 'skillbot_s0_ci', user: 's0_migrator',
      password: 's0_disposable_fixture_only', max: 2, connectionTimeoutMillis: 1000 });
    const identity = await setup.query(`SELECT current_database() AS db,current_user AS usr,
      current_setting('server_version_num')::int AS version,rolsuper FROM pg_roles WHERE rolname=current_user`);
    expect(identity.rows[0]).toMatchObject({ db: 'skillbot_s0_ci', usr: 's0_migrator', rolsuper: false });
    expect(identity.rows[0].version).toBeGreaterThanOrEqual(170000); expect(identity.rows[0].version).toBeLessThan(180000);
    for (const id of ['fixture:meeting-notes', 'fixture:table-review']) {
      await setup.query(`INSERT INTO skillbot_s0.selected_skill_refs(id,revision,fixture,origin,created_at)
        VALUES($1,'d1-v1',true,'SYNTHETIC_FIXTURE',clock_timestamp()) ON CONFLICT(id,revision) DO NOTHING`, [id]);
    }
    await setup.query(`INSERT INTO skillbot_s0.target_selections(id,fixture,product,surface,method,created_at)
      VALUES($1,true,'S0_MOCK','TEST_SURFACE','MOCK',clock_timestamp()) ON CONFLICT(product,surface,method) DO NOTHING`, [randomUUID()]);
    for (let i = 0; i < 2; i++) {
      const owner = randomUUID(), token = randomBytes(32).toString('base64url');
      const result = await setup.query(`INSERT INTO skillbot_s0.guest_sessions(id,token_digest,created_at,updated_at,expires_at)
        VALUES($1,$2,clock_timestamp()-interval '120s',clock_timestamp(),clock_timestamp()+interval '120s') RETURNING expires_at`, [owner, guestTokenDigest(token)]);
      guests.push({ owner, token, expires: result.rows[0].expires_at.toISOString() });
    }
    const runtime = new Pool({ host: '127.0.0.1', port: 5432, database: 'skillbot_s0_ci', user: 's0_guest_app',
      password: 's0_guest_app_fixture_only', max: 1, connectionTimeoutMillis: 1000 });
    try {
      const result = await runtime.query(`SELECT current_user AS usr,rolsuper,rolcreatedb,rolcreaterole,rolbypassrls,
        has_database_privilege(current_user,current_database(),'CREATE') AS db_create,
        has_schema_privilege(current_user,'skillbot_s0','CREATE') AS schema_create,
        has_table_privilege(current_user,'skillbot_s0.outbox_events','SELECT') AS outbox_read
        FROM pg_roles WHERE rolname=current_user`);
      expect(result.rows[0]).toEqual({ usr: 's0_guest_app', rolsuper: false, rolcreatedb: false, rolcreaterole: false,
        rolbypassrls: false, db_create: false, schema_create: false, outbox_read: false });
    } finally { await runtime.end(); }
    app = await NestFactory.create(JourneyTestModule.forDisposableTest(options), { bodyParser: false, logger: false });
    const graph = app.getHttpAdapter().getInstance(); graph.disable('etag'); graph.set('trust proxy', false);
    app.use((request: IncomingMessage, _response: unknown, next: () => void) => {
      envelopes.push(envelope(request)); next();
    });
    await app.listen(0, '127.0.0.1'); port = (app.getHttpServer().address() as AddressInfo).port;
  });
  beforeEach(() => { envelopes.length = 0; });
  afterEach(context => {
    if (context.task.result?.state === 'fail') console.error('D1 safe received envelope only:', JSON.stringify(envelopes));
  });
  afterAll(async () => { await app?.close(); await setup?.end(); });
  async function call(path: string, guest = 0, body?: string, extra: Record<string, string> = {}, method = body === undefined ? 'GET' : 'POST') {
    const g = guests[guest]!;
    const payload = body ?? '';
    return new Promise<Response>((resolve, reject) => {
      const req = httpRequest({ host: '127.0.0.1', port, agent: false, method, path: `/api/v1/journeys${path}`,
        headers: { Host: '127.0.0.1:3000', Origin: origin, 'Sec-Fetch-Site': 'same-origin',
          Cookie: `skillbot_guest_dev=${g.token}`, 'X-CSRF-Token': csrfProof(g.token, g.owner, g.expires, origin),
          'Content-Type': 'application/json', ...(body === undefined ? {} : { 'Content-Length': String(Buffer.byteLength(payload)) }),
          ...extra } }, res => {
        const chunks: Buffer[] = [];
        res.on('data', (chunk: Buffer) => { chunks.push(chunk); });
        res.once('error', () => reject(new Error('D1 fixture response error')));
        res.once('aborted', () => reject(new Error('D1 fixture response aborted')));
        res.once('end', () => {
          try {
            const headers = new Headers();
            for (let i = 0; i < res.rawHeaders.length; i += 2) headers.append(res.rawHeaders[i]!, res.rawHeaders[i + 1]!);
            const noBody = method === 'HEAD' || [204, 205, 304].includes(res.statusCode!);
            resolve(new Response(noBody ? null : Buffer.concat(chunks).toString('utf8'), { status: res.statusCode!, headers }));
          } catch { reject(new Error('D1 fixture response conversion failed')); }
        });
      });
      req.once('error', () => reject(new Error('D1 fixture request error')));
      req.end(body);
    });
  }
  async function create(input: unknown, guest = 0) {
    const r = await call('', guest, JSON.stringify(input)); expect(r.status).toBe(201);
    expect(r.headers.get('cache-control')).toBe('no-store'); expect(r.headers.get('set-cookie')).toBeNull();
    return ResolvedJourneyResponseSchema.parse(await r.json());
  }
  async function rows() { return Number((await setup.query('SELECT count(*)::int AS n FROM skillbot_s0.journeys')).rows[0].n); }

  it('both A and B persist an unselected journey, explicit selection same fixture/target and owner', async () => {
    for (const input of [requestA, requestB]) {
      CreateJourneyRequestSchema.parse(input);
      const resolved = await create(input); expect(resolved.journey.selectedSkill).toBeNull();
      const r = await call(`/${resolved.journey.id}/selection`, 0, JSON.stringify({ selectedSkill: resolved.choice.selectedSkill, target: resolved.choice.target }));
      expect(r.status).toBe(200);
      const selected = ResolvedJourneyResponseSchema.parse(await r.json());
      expect(selected.journey.id).toBe(resolved.journey.id); expect(selected.journey.selectedSkill).toEqual(resolved.choice.selectedSkill);
      const stored = await setup.query('SELECT owner_session_id,selected_skill_id,selected_skill_revision FROM skillbot_s0.journeys WHERE id=$1', [selected.journey.id]);
      expect(stored.rows[0]).toMatchObject({ owner_session_id: guests[0]!.owner, selected_skill_id: 'fixture:meeting-notes', selected_skill_revision: 'd1-v1' });
      expect((await call(`/${selected.journey.id}`)).status).toBe(200);
      const conditional = await call(`/${selected.journey.id}`, 0, undefined, { 'If-None-Match': '*' });
      expect(conditional.status).toBe(200); expect(conditional.headers.get('etag')).toBeNull();
      const noHead = await call(`/${selected.journey.id}`, 0, undefined, {}, 'HEAD');
      expect(noHead.status).toBe(405); expect(noHead.headers.get('set-cookie')).toBeNull();
    }
  });
  it('guest B cannot read/select guest A: foreign and unknown404 same safe envelope excluding correlation id', async () => {
    const resolved = await create(requestA);
    for (const method of ['GET', 'POST']) {
      const body = method === 'POST' ? JSON.stringify({ selectedSkill: resolved.choice.selectedSkill, target: resolved.choice.target }) : undefined;
      const suffix = method === 'POST' ? '/selection' : '';
      const foreign = await call(`/${resolved.journey.id}${suffix}`, 1, body);
      const unknown = await call(`/${randomUUID()}${suffix}`, 1, body);
      expect(foreign.status).toBe(404); expect(unknown.status).toBe(404);
      const f = ErrorResponseSchema.parse(await foreign.json()), u = ErrorResponseSchema.parse(await unknown.json());
      expect(f.error.code).toBe(u.error.code); expect(f.error.message).toBe(u.error.message);
      expect(foreign.headers.get('cache-control')).toBe('no-store'); expect(foreign.headers.get('set-cookie')).toBeNull();
    }
    const row = await setup.query('SELECT selected_skill_id FROM skillbot_s0.journeys WHERE id=$1', [resolved.journey.id]);
    expect(row.rows[0].selected_skill_id).toBeNull();
  });
  it('invalid/missing cookie401 and wrong Origin/proof403 do not allocate', async () => {
    const before = await rows();
    for (const [headers, expected] of [
      [{ Cookie: '' }, 401], [{ Cookie: 'skillbot_guest_dev=invalid' }, 401],
      [{ Origin: 'https://foreign.invalid' }, 403], [{ 'X-CSRF-Token': '' }, 403],
      [{ 'X-CSRF-Token': csrfProof(guests[1]!.token, guests[1]!.owner, guests[1]!.expires, origin) }, 403],
    ] as [Record<string, string>, number][]) {
      const r = await call('', 0, JSON.stringify(requestA), headers);
      expect(r.status).toBe(expected); expect(r.headers.get('cache-control')).toBe('no-store'); expect(r.headers.get('set-cookie')).toBeNull();
    }
    expect(await rows()).toBe(before);
  });
  it('unknown/ambiguous/forged/duplicate/oversized input never allocates orphan resources', async () => {
    const before = await rows();
    const catalogueBefore = await setup.query(`SELECT (SELECT count(*) FROM skillbot_s0.selected_skill_refs)::int AS skills,
      (SELECT count(*) FROM skillbot_s0.target_selections)::int AS targets`);
    for (const body of [JSON.stringify({ entryPath: 'A', intent: 'no fixture' }), JSON.stringify({ entryPath: 'A', intent: 'meeting table' }),
      JSON.stringify({ ...requestA, ownerId: guests[1]!.owner }), '{"entryPath":"A","intent":"meeting","intent":"table"}', 'x'.repeat(8193)]) {
      const r = await call('', 0, body); expect([400, 404, 413]).toContain(r.status); expect(r.headers.get('set-cookie')).toBeNull();
    }
    expect(await rows()).toBe(before);
    const catalogueAfter = await setup.query(`SELECT (SELECT count(*) FROM skillbot_s0.selected_skill_refs)::int AS skills,
      (SELECT count(*) FROM skillbot_s0.target_selections)::int AS targets`);
    expect(catalogueAfter.rows).toEqual(catalogueBefore.rows);
  });
  it('query/body-owner/method override and unsupported media cannot bypass strict DTOs', async () => {
    const before = await rows();
    expect((await call('?ownerId=forged', 0, JSON.stringify(requestA))).status).toBe(400);
    expect((await call('', 0, JSON.stringify(requestA), { 'X-HTTP-Method-Override': 'GET' })).status).toBe(400);
    expect((await call('', 0, JSON.stringify(requestA), { 'Content-Type': 'text/plain' })).status).toBe(415);
    expect((await call('', 0, JSON.stringify(requestA), { 'X-Forwarded-Host': 'evil.invalid' })).status).toBe(403);
    expect(await rows()).toBe(before);
  });
  it('wrong revision/foreign fixture/forged target denied, original unselected journey unchanged', async () => {
    const resolved = await create(requestA);
    for (const body of [
      { selectedSkill: { ...resolved.choice.selectedSkill, revision: 'wrong' }, target: resolved.choice.target },
      { selectedSkill: { ...resolved.choice.selectedSkill, id: 'fixture:table-review' }, target: resolved.choice.target },
      { selectedSkill: resolved.choice.selectedSkill, target: { ...resolved.choice.target, product: 'REAL_VENDOR' } },
    ]) expect((await call(`/${resolved.journey.id}/selection`, 0, JSON.stringify(body))).status).toBe(400);
    const read = ResolvedJourneyResponseSchema.parse(await (await call(`/${resolved.journey.id}`)).json());
    expect(read.journey.selectedSkill).toBeNull();
  });
  it('real transaction failure after INSERT rolls back without orphan row or success', async () => {
    const pool = new Pool({ host: '127.0.0.1', port: 5432, database: 'skillbot_s0_ci', user: 's0_guest_app',
      password: 's0_guest_app_fixture_only', max: 1, connectionTimeoutMillis: 1000 });
    const before = await rows();
    const db = { acquire: async () => {
      const real = await pool.connect();
      return { query: async (sql: string, values?: unknown[]) => {
        if (sql === 'COMMIT') {
          // A real SQL error aborts the open PostgreSQL transaction, not a fake receipt.
          await real.query('SELECT 1 / 0');
        }
        return real.query(sql, values);
      }, release: (discard?: boolean) => real.release(discard) } as unknown as PoolClient;
    } } as DbService;
    const request = {}, g = guests[0]!;
    issueContext(request, { ownerId: g.owner, digest: guestTokenDigest(g.token), expiresAt: g.expires, mutation: true });
    try {
      const repository = new JourneyRepository(db, new SyntheticFixtureResolver());
      await expect(repository.execute(requestContext(request), { kind: 'create', intent: requestA })).rejects.toMatchObject({ status: 503 });
      expect(await rows()).toBe(before);
    } finally { await pool.end(); }
  });
  it('real expired/revoked guest denied; stale server context rechecked before SQL write', async () => {
    const g = guests[1]!; const request = {};
    issueContext(request, { ownerId: g.owner, digest: guestTokenDigest(g.token), expiresAt: g.expires, mutation: true });
    const before = await rows();
    await setup.query('UPDATE skillbot_s0.guest_sessions SET revoked_at=clock_timestamp() WHERE id=$1', [g.owner]);
    expect((await call('', 1, JSON.stringify(requestB))).status).toBe(401);
    await expect(app.get(JourneyRepository).execute(requestContext(request), { kind: 'create', intent: requestB })).rejects.toMatchObject({ status: 401 });
    await setup.query('UPDATE skillbot_s0.guest_sessions SET expires_at=clock_timestamp()-interval \'1s\' WHERE id=$1', [guests[0]!.owner]);
    expect((await call('', 0, JSON.stringify(requestA))).status).toBe(401);
    expect(await rows()).toBe(before);
  });
});

// Graph source assertion: disconnected root is reviewed; never import it into AppModule.
// SQL/COMMIT-failure rollback and byte-level parser counterexamples are additionally
// authored in journey.repository.spec.ts / journey-http.policy.spec.ts without PG.
