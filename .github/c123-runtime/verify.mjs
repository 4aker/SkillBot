import { spawn, spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { writeFileSync, readFileSync } from 'node:fs';
import { inWindow, sanitize, cutoff } from './evidence.mjs';
import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';

// This file is a fixture runner, not application code. Only the isolated container
// receives synthetic CI/PG values. No .env loader or external database target.
const require = createRequire('/work/package.json');
const { Client } = require('pg');
const status = Object.fromEntries(['lint', 'typecheck', 'contracts', 'api-unit', 'web-unit',
  'test-source-typecheck', 'c2-nest-ownership', 'c3-http-parser-cookie', 'c3-vite-proxy',
  'c2-real-owner-sql', 'c3-real-db-http', 'build', 'baseline-db', 'fixture-grants',
  'c1-concurrency', 'least-privilege', 'c1-runtime-lifecycle', 'health-regression'].map(name => [name, 'NOT_RUN']));
// Do not fabricate coverage: no reviewed exact-subject tests exist for these gaps.
for (const name of ['c3-vite-proxy', 'c2-real-owner-sql', 'c3-real-db-http']) {
  status[name] = 'NOT_RUN_MISSING_REVIEWED_TEST';
  writeFileSync(`/evidence/${name}.txt`, 'Missing reviewed integration test; separate bounded dispatch required.\n');
}
writeFileSync('/evidence/verification-status.json', JSON.stringify(status, null, 2) + '\n');
const common = { ...process.env, CI: 'true', GITHUB_ACTIONS: 'true',
  npm_config_ignore_scripts: 'true', npm_config_offline: 'true' };
// Bound async fixture helpers at cutoff as well as synchronous child timeouts.
const expiry = setTimeout(() => process.exit(1), Math.max(1, cutoff - Date.now()));
expiry.unref();
const migration = { ...common, S0_DB_EXECUTION: 'DISPOSABLE_CI',
  S0_PGHOST: '127.0.0.1', S0_PGPORT: '5432', S0_PGDATABASE: 'skillbot_s0_ci',
  S0_PGUSER: 's0_migrator', S0_PGPASSWORD: 's0_disposable_fixture_only' };
const appEnv = { ...common, PGHOST: '127.0.0.1', PGPORT: '5432', PGDATABASE: 'skillbot_s0_ci',
  PGUSER: 's0_guest_app', PGPASSWORD: 's0_guest_app_fixture_only' };
const testEnv = { ...common, PGHOST: '127.0.0.1', PGPORT: '5432', PGDATABASE: 'skillbot_s0_ci',
  PGUSER: 's0_guest_test', PGPASSWORD: 's0_guest_fixture_only', C1_SESSION_DB_TEST: 'DISPOSABLE_CI' };

// Fixed inventory read from guest-session.postgres.spec.ts on immutable SUBJECT
// 901b43e06d0322140f49dd233548b8330e1917f6 (same reviewed C1 spec).
const c1Inventory = [
  'two concurrent rotate calls yield exactly one winner, same owner/expiry, old digest invalid',
  'rotate first: stale revoke cannot revoke winning new token or fall back to UUID',
  'revoke first: rotate cannot resurrect token, repeat revoke loses',
  'concurrent rotate/revoke has one winner and never resurrects a revoked session',
  'unknown and already-expired credentials cannot resolve, rotate or revoke',
  'expiry while waiting for row lock is rechecked using post-lock server time',
  'unique digest collision rolls back rotation, keeping original credential and owner active',
];

function record(name, code) {
  status[name] = code;
  writeFileSync('/evidence/verification-status.json', JSON.stringify(status, null, 2) + '\n');
  console.log(name, code === 0 ? 'PASS' : `FAIL (${code})`);
}
function command(name, args, env = common) {
  if (!inWindow()) { record(name, 'NOT_RUN_WINDOW_EXPIRED'); return false; }
  const result = spawnSync('npm', args, { env, encoding: 'utf8', timeout: Math.min(240000, cutoff - Date.now()), maxBuffer: 10 * 1024 * 1024 });
  writeFileSync(`/evidence/${name}.txt`, sanitize((result.stdout ?? '') + (result.stderr ?? '')) + `\nexit=${result.status ?? 'PROCESS_ERROR_OR_TIMEOUT'}\n`);
  let code = result.status ?? 'PROCESS_ERROR_OR_TIMEOUT';
  if (name === 'c1-concurrency' && code === 0) {
    try {
      const report = JSON.parse(readFileSync('/tmp/c1-concurrency.json', 'utf8'));
      const assertions = report.testResults.flatMap(suite => suite.assertionResults);
      const titles = assertions.map(test => test.title).sort();
      if (report.numTotalTests !== c1Inventory.length || report.numPassedTests !== report.numTotalTests ||
          report.numPendingTests !== 0 || report.numFailedTests !== 0 || report.success !== true ||
          JSON.stringify(titles) !== JSON.stringify([...c1Inventory].sort()) ||
          assertions.some(test => test.status !== 'passed')) code = 'INCOMPLETE_C1_DB_DISCOVERY';
    } catch { code = 'MISSING_C1_DB_DISCOVERY'; }
  }
  record(name, code);
  return code === 0;
}
async function gate(name, fn) {
  if (!inWindow()) { record(name, 'NOT_RUN_WINDOW_EXPIRED'); return false; }
  try { await fn(); if (!inWindow()) throw new Error('Execution window expired'); writeFileSync(`/evidence/${name}.txt`, 'PASS: fixture assertions completed\n'); record(name, 0); return true; }
  catch (error) {
    // Only fixed fixture values live here; no env/connection string/rows dumped.
    writeFileSync(`/evidence/${name}.txt`, sanitize(`${error?.name ?? 'Error'}: ${error?.message ?? 'failed'}\n`));
    record(name, 1); return false;
  }
}
function client(user, password) {
  return new Client({ host: '127.0.0.1', port: 5432, database: 'skillbot_s0_ci',
    user, password, connectionTimeoutMillis: 1000, statement_timeout: 5000 });
}

command('lint', ['run', 'lint']);
command('typecheck', ['run', 'typecheck']);
command('contracts', ['test', '--workspace', '@skillbot/contracts']); // includes unchanged B golden snapshots + C manifest
command('api-unit', ['test', '--workspace', '@skillbot/api']); // C1 DB opt-in separately below
command('web-unit', ['test', '--workspace', '@skillbot/web']);
command('c2-nest-ownership', ['exec', '--workspace', '@skillbot/api', '--', 'vitest', 'run', 'src/authorization']);
command('c3-http-parser-cookie', ['exec', '--workspace', '@skillbot/api', '--', 'vitest', 'run', 'src/session-transport']);
// Existing API tsconfig excludes specs: independently include their source in this gate.
writeFileSync('/tmp/c1-test-types.json', JSON.stringify({ extends: '/work/apps/api/tsconfig.json',
  compilerOptions: { noEmit: true, typeRoots: ['/work/node_modules/@types'] }, include: ['/work/apps/api/src/**/*.ts'], exclude: [] }));
const testTypes = inWindow() ? spawnSync('node', ['/work/node_modules/typescript/bin/tsc', '-p', '/tmp/c1-test-types.json'],
  { env: common, encoding: 'utf8', timeout: Math.min(120000, cutoff - Date.now()) }) : { status: null };
writeFileSync('/evidence/test-source-typecheck.txt', sanitize((testTypes.stdout ?? '') + (testTypes.stderr ?? '')) + `\nexit=${testTypes.status ?? 'PROCESS_ERROR_OR_TIMEOUT'}\n`);
record('test-source-typecheck', testTypes.status ?? 'PROCESS_ERROR_OR_TIMEOUT');
const built = command('build', ['run', 'build']);
// Existing CI-only runner validates database identity and PG17; no spoofed local target.
const migrated = command('baseline-db', ['run', 'test:integration', '--workspace', '@skillbot/database'], migration);
// Do not copy arbitrary worker-generated files/raw DB captures into artifacts.
if (migrated) {
  const granted = await gate('fixture-grants', async () => {
    const owner = client('s0_migrator', 's0_disposable_fixture_only');
    await owner.connect();
    try {
      await owner.query('GRANT USAGE ON SCHEMA skillbot_s0 TO s0_guest_app, s0_guest_test');
      await owner.query('GRANT SELECT, INSERT, UPDATE ON skillbot_s0.guest_sessions TO s0_guest_app, s0_guest_test');
      // Baseline grants no PUBLIC schema/table rights. No domain grants or membership.
    } finally { await owner.end(); }
  });
  if (granted) {
    command('c1-concurrency', ['exec', '--workspace', '@skillbot/api', '--', 'vitest', 'run',
      'src/guest-sessions/guest-session.postgres.spec.ts', '--reporter=default', '--reporter=json',
      '--outputFile=/tmp/c1-concurrency.json'], testEnv);
    await gate('least-privilege', async () => {
      const app = client('s0_guest_app', 's0_guest_app_fixture_only');
      await app.connect();
      try {
        const { rows: [identity] } = await app.query(`SELECT current_database() AS db, current_user AS usr,
          current_setting('server_version_num')::int AS version, rolsuper, rolcreatedb, rolcreaterole,
          has_database_privilege(current_user,current_database(),'CREATE') AS db_create,
          has_schema_privilege(current_user,'public','CREATE') AS public_create
          FROM pg_roles WHERE rolname=current_user`);
        assert.equal(identity.db, 'skillbot_s0_ci'); assert.equal(identity.usr, 's0_guest_app');
        assert(identity.version >= 170000 && identity.version < 180000);
        for (const key of ['rolsuper', 'rolcreatedb', 'rolcreaterole', 'db_create', 'public_create']) assert.equal(identity[key], false);
        const id = randomUUID(), first = randomBytes(32), second = randomBytes(32);
        await app.query('BEGIN');
        try {
          await app.query(`INSERT INTO skillbot_s0.guest_sessions
            (id,token_digest,created_at,updated_at,expires_at) VALUES
            ($1,$2,clock_timestamp(),clock_timestamp(),clock_timestamp()+interval '60 seconds')`, [id,first]);
          assert.equal((await app.query('SELECT id FROM skillbot_s0.guest_sessions WHERE token_digest=$1',[first])).rowCount,1);
          await app.query('UPDATE skillbot_s0.guest_sessions SET token_digest=$2 WHERE token_digest=$1',[first,second]);
          await app.query('UPDATE skillbot_s0.guest_sessions SET revoked_at=clock_timestamp() WHERE token_digest=$1',[second]);
          const denied = [
            'CREATE TABLE skillbot_s0.c1_forbidden(id int)',
            'CREATE TABLE public.c1_forbidden(id int)',
            'ALTER TABLE skillbot_s0.guest_sessions ADD COLUMN c1_forbidden int',
            'DROP TABLE skillbot_s0.guest_sessions',
            'TRUNCATE skillbot_s0.guest_sessions',
            'DELETE FROM skillbot_s0.guest_sessions',
            'SELECT * FROM skillbot_s0.journeys',
            'SELECT * FROM skillbot_s0.migration_history',
            'SELECT * FROM public.unrelated_sentinel',
          ];
          for (const sql of denied) {
            await app.query('SAVEPOINT denial');
            let deniedCode;
            try { await app.query(sql); } catch (error) { deniedCode = error.code; }
            await app.query('ROLLBACK TO SAVEPOINT denial');
            assert.equal(deniedCode, '42501', 'Runtime privilege denial required');
          }
        } finally { await app.query('ROLLBACK'); }
        writeFileSync('/evidence/least-privilege-identity.json', JSON.stringify(identity,null,2)+'\n');
      } finally { await app.end(); }
    });
    if (built) {
      await gate('c1-runtime-lifecycle', async () => {
        // Exercise real Nest provider composition using only approved fixture target.
        Object.assign(process.env, appEnv);
        require('reflect-metadata');
        const { NestFactory } = require('@nestjs/core');
        const { GuestSessionModule } = require('/work/apps/api/dist/guest-sessions/guest-session.module.js');
        const { GuestSessionService } = require('/work/apps/api/dist/guest-sessions/guest-session.service.js');
        const context = await NestFactory.createApplicationContext(GuestSessionModule.forDisposableTest({
          profile: 'disposable-test', ttlSeconds: 60,
          cookie: { profile: 'loopback-http', origin: 'http://127.0.0.1:5173', apiBindHost: '127.0.0.1' },
        }), { logger: false });
        try {
          const service = context.get(GuestSessionService);
          const created = await service.create();
          const bearer = receipt => receipt.cookieHeader().split(';')[0].split('=')[1];
          const first = bearer(created);
          const before = await service.resolve(first);
          assert(before);
          assert.deepEqual(Object.keys(created), []);
          assert(!JSON.stringify({ ...created }).includes(before.ownerId));
          const rotated = await service.rotate(first);
          assert(rotated);
          const second = bearer(rotated);
          assert.notEqual(first, second);
          const after = await service.resolve(second);
          assert.equal(after.ownerId, before.ownerId);
          assert.equal(after.expiresAt.toISOString(), before.expiresAt.toISOString());
          assert.equal(await service.resolve(first), null);
          assert.equal(await service.revoke(first), null);
          assert((await service.revoke(second)).cookieHeader().includes('Max-Age=0'));
          assert.equal(await service.resolve(second), null);
          assert.equal(await service.rotate(second), null);
          assert(!JSON.stringify(created).includes(first));
        } finally { await context.close(); }
      });
      await gate('health-regression', async () => {
        async function check(port, dbPort, expectedStatus) {
          let output = '';
          const api = spawn('node', ['apps/api/dist/main.js'], { env: { ...appEnv,
            API_HOST: '127.0.0.1', API_PORT: String(port), PGPORT: String(dbPort) }, stdio: ['ignore', 'pipe', 'pipe'] });
          const collect = chunk => { if (output.length < 1024 * 1024) output += chunk; };
          api.stdout.on('data', collect); api.stderr.on('data', collect);
          try {
            let response;
            for (let attempt=0;attempt<30;attempt++) {
              try { response=await fetch(`http://127.0.0.1:${port}/api/v1/health`); break; }
              catch { await new Promise(resolve=>setTimeout(resolve,100)); }
            }
            assert(response, 'API did not listen');
            assert.equal(response.status,expectedStatus);
            assert.equal(response.headers.get('set-cookie'),null);
            const body=await response.json();
            assert.equal(body.service,'skillbot-api');
            assert.equal(body.db,expectedStatus===200?'up':'down');
            assert.equal(body.status,expectedStatus===200?'ok':'degraded');
            writeFileSync(`/evidence/health-${expectedStatus}.json`, JSON.stringify(body,null,2)+'\n');
            const absent=await fetch(`http://127.0.0.1:${port}/api/v1/guest-sessions/current`);
            assert.equal(absent.status,404);
          } finally {
            if (api.exitCode === null && api.signalCode === null) {
              const closed = new Promise(resolve=>api.once('close',resolve));
              api.kill('SIGTERM'); await closed;
            }
            writeFileSync(`/evidence/health-${expectedStatus}-process.txt`, sanitize(output));
          }
        }
        await check(3000,5432,200);
        await check(3001,1,503);
      });
    } else { record('c1-runtime-lifecycle','NOT_RUN_BUILD_FAILED'); record('health-regression','NOT_RUN_BUILD_FAILED'); }
  } else { record('c1-concurrency','NOT_RUN_GRANTS_FAILED'); record('least-privilege','NOT_RUN_GRANTS_FAILED'); }
} else { record('fixture-grants','NOT_RUN_BASELINE_DB_FAILED'); record('c1-concurrency','NOT_RUN_BASELINE_DB_FAILED'); }
clearTimeout(expiry);
if (Object.values(status).some(code=>code!==0)) process.exitCode=1;
