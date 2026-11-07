import { randomBytes, randomUUID } from 'node:crypto';
import { Pool } from 'pg';
import { guestTokenDigest } from '../guest-sessions/guest-token';
import type { GuestSessionOptions } from '../guest-sessions/guest-session.types';

/** Test-only targeting guards, NOT authority to run/spoof CI. No pool until opt-in. */
const requested = process.env.C123_INTEGRATION_TEST === 'DISPOSABLE_CI';
export const integrationAllowed = requested && process.env.GITHUB_ACTIONS === 'true' &&
  process.env.CI === 'true' && process.env.PGHOST === '127.0.0.1' && process.env.PGPORT === '5432' &&
  process.env.PGDATABASE === 'skillbot_s0_ci' && process.env.PGUSER === 's0_guest_app' &&
  process.env.PGPASSWORD === 's0_guest_app_fixture_only';
if (requested && !integrationAllowed) throw new Error('C123 integration requires separately approved disposable CI identity');
export const options: GuestSessionOptions = { profile: 'disposable-test', ttlSeconds: 60,
  cookie: { profile: 'loopback-http', origin: 'http://127.0.0.1:5173', apiBindHost: '127.0.0.1' } };
export function fixturePool(role: 's0_migrator' | 's0_guest_app' | 's0_c2_probe'): Pool {
  if (!integrationAllowed) throw new Error('Disposable CI opt-in required before pool');
  const password = role === 's0_migrator' ? 's0_disposable_fixture_only'
    : role === 's0_guest_app' ? 's0_guest_app_fixture_only' : 's0_c2_probe_fixture_only';
  const pool = new Pool({ host: '127.0.0.1', port: 5432, database: 'skillbot_s0_ci', user: role, password,
    max: 6, connectionTimeoutMillis: 1000, statement_timeout: 5000, application_name: `c123-${role}` });
  pool.on('error', () => undefined);
  return pool;
}
export async function verifyIdentity(pool: Pool, role: string): Promise<void> {
  const { rows: [row] } = await pool.query(`SELECT current_database() AS db,current_user AS role,
    current_setting('server_version_num')::int AS version,rolsuper,rolcreatedb,rolcreaterole,rolbypassrls,
    has_database_privilege(current_user,current_database(),'CREATE') AS db_create
    FROM pg_roles WHERE rolname=current_user`);
  if (!row || row.db !== 'skillbot_s0_ci' || row.role !== role || row.version < 170000 || row.version >= 180000 ||
      row.rolsuper || row.rolcreatedb || row.rolcreaterole || row.rolbypassrls || (role !== 's0_migrator' && row.db_create)) {
    throw new Error('Disposable PG17 identity precondition failed');
  }
}
export async function seedSession(setup: Pool) {
  const token = randomBytes(32).toString('base64url'), id = randomUUID();
  const { rows: [row] } = await setup.query(`INSERT INTO skillbot_s0.guest_sessions
    (id,token_digest,created_at,updated_at,expires_at) VALUES
    ($1,$2,clock_timestamp()-interval '120 seconds',clock_timestamp(),clock_timestamp()+interval '60 seconds')
    RETURNING expires_at`, [id, guestTokenDigest(token)]);
  return { id, token, digest: guestTokenDigest(token), expiresAt: (row.expires_at as Date).toISOString() };
}
export async function seedChain(setup: Pool) {
  const session = await seedSession(setup);
  const journey = randomUUID(), consent = randomUUID(), attempt = randomUUID(), evidence = randomUUID();
  const skill = `fixture:c123-${randomUUID()}`;
  await setup.query(`INSERT INTO skillbot_s0.selected_skill_refs VALUES ($1,'1',true,'SYNTHETIC_FIXTURE',clock_timestamp())`, [skill]);
  // Unique fixed mock target may already exist after baseline or another suite.
  await setup.query(`INSERT INTO skillbot_s0.target_selections VALUES ($1,true,'S0_MOCK','TEST_SURFACE','MOCK',clock_timestamp())
    ON CONFLICT (product,surface,method) DO NOTHING`, [randomUUID()]);
  const { rows: [target] } = await setup.query(`SELECT id FROM skillbot_s0.target_selections
    WHERE product='S0_MOCK' AND surface='TEST_SURFACE' AND method='MOCK'`);
  await setup.query(`INSERT INTO skillbot_s0.journeys
    (id,owner_session_id,entry_path,input_kind,input_text,created_at,updated_at)
    VALUES ($1,$2,'A','INTENT','synthetic integration fixture',clock_timestamp(),clock_timestamp())`, [journey, session.id]);
  await setup.query(`INSERT INTO skillbot_s0.consent_receipts VALUES
    ($1,$2,$3,$4,'1',$5,'MOCK','MOCK_CONNECT','fixture-v1',clock_timestamp(),clock_timestamp()+interval '60 seconds')`,
  [consent, journey, session.id, skill, target.id]);
  await setup.query(`INSERT INTO skillbot_s0.attempts
    (id,journey_id,owner_session_id,consent_receipt_id,action,idempotency_key,request_fingerprint,operation_state,created_at,updated_at)
    VALUES ($1,$2,$3,$4,'MOCK_CONNECT',$5,$6,'QUEUED',clock_timestamp(),clock_timestamp())`,
  [attempt, journey, session.id, consent, randomUUID(), randomBytes(32)]);
  await setup.query(`INSERT INTO skillbot_s0.evidence_records VALUES
    ($1,$2,'MOCK_ADAPTER','ATTEMPT_RECORDED','UNVERIFIED',clock_timestamp(),clock_timestamp())`, [evidence, attempt]);
  return { ...session, journey, consent, attempt, evidence };
}
/** Observation, not sleep-based lock race. Only fixture connections/known backend IDs. */
export async function waitForBlock(pool: Pool, blockerPid: number, waiterPid: number): Promise<void> {
  const deadline = performance.now() + 3000;
  while (performance.now() < deadline) {
    const { rows: [row] } = await pool.query('SELECT $1::int=ANY(pg_blocking_pids($2::int)) AS blocked', [blockerPid, waiterPid]);
    if (row.blocked) return;
  }
  throw new Error('Required lock interleaving was not observed');
}
