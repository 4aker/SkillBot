import { spawn, spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { writeFileSync, readFileSync } from 'node:fs';
import { inWindow, sanitize, cutoff } from './evidence.mjs';
import { inventories } from './inventories.mjs';
import { discovery } from './discovery.mjs';
import { prepareD1Fixture } from './d1-fixture.mjs';
import { functionalAuditObservation } from './functional-audit.mjs';
import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';

// This file is a fixture runner, not application code. Only the isolated container
// receives synthetic CI/PG values. No .env loader or external database target.
const require = createRequire('/work/package.json');
const { Client } = require('pg');
const apiRequire = createRequire('/work/apps/api/package.json');
const webRequire = createRequire('/work/apps/web/package.json');
const toolchain = { apiVitest: apiRequire('vitest/package.json').version,
  webVitest: webRequire('vitest/package.json').version, typescriptEslint: require('typescript-eslint/package.json').version };
assert.deepEqual(toolchain, { apiVitest: '4.1.12', webVitest: '4.1.12', typescriptEslint: '8.72.1' });
writeFileSync('/evidence/toolchain.txt', JSON.stringify(toolchain) + '\n');
const status = Object.fromEntries(['lint', 'typecheck', 'contracts', 'api-unit', 'web-unit',
  'test-source-typecheck', 'c2-nest-ownership', 'c3-http-parser-cookie', 'c3-vite-proxy',
  'c2-real-owner-sql', 'c3-real-db-http', 'build', 'baseline-db', 'fixture-grants',
  'c1-concurrency', 'least-privilege', 'c1-runtime-lifecycle', 'health-regression'].map(name => [name, 'NOT_RUN']));
writeFileSync('/evidence/verification-status.json', JSON.stringify(status, null, 2) + '\n');
const phaseOrder = [];
const d1Status = { 'd1-fixture-acl': 'NOT_RUN', 'd1-real-db-http': 'NOT_RUN' };
writeFileSync('/evidence/d1-status.json', JSON.stringify(d1Status, null, 2) + '\n');
// Scope is fixed for this preparation unit. Proxy/full CI are NOT executed or waived.
record('web-unit', 'NOT_RUN_API_PG_SCOPE');
record('c3-vite-proxy', 'NOT_RUN_C123_QA_02');
writeFileSync('/evidence/web-unit.txt', 'NOT_RUN: separate Web/Playwright checkpoint\n');
writeFileSync('/evidence/c3-vite-proxy.txt', 'NOT_RUN: C123-QA-02 remains OPEN\n');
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

const integrationEnv = { ...appEnv, C123_INTEGRATION_TEST: 'DISPOSABLE_CI' };

function record(name, code) {
  if (Object.hasOwn(d1Status, name)) {
    d1Status[name] = code;
    writeFileSync('/evidence/d1-status.json', JSON.stringify(d1Status, null, 2) + '\n');
  } else {
    assert(Object.hasOwn(status, name), 'Unknown verification gate');
    status[name] = code;
    writeFileSync('/evidence/verification-status.json', JSON.stringify(status, null, 2) + '\n');
  }
  if (code === 0 && ['c3-real-db-http', 'c2-real-owner-sql', 'c1-concurrency', 'least-privilege',
    'c1-runtime-lifecycle', 'd1-fixture-acl', 'd1-real-db-http'].includes(name)) {
    phaseOrder.push(name);
    writeFileSync('/evidence/phase-status.json', JSON.stringify({ completed: phaseOrder }) + '\n');
  }
  console.log(name, code === 0 ? 'PASS' : `FAIL (${code})`);
}
function command(name, args, env = common) {
  if (!inWindow()) { record(name, 'NOT_RUN_WINDOW_EXPIRED'); return false; }
  const result = spawnSync('npm', args, { env, encoding: 'utf8', timeout: Math.min(240000, cutoff - Date.now()), maxBuffer: 10 * 1024 * 1024 });
  writeFileSync(`/evidence/${name}.txt`, sanitize((result.stdout ?? '') + (result.stderr ?? '')) + `\nexit=${result.status ?? 'PROCESS_ERROR_OR_TIMEOUT'}\n`);
  let code = result.status ?? 'PROCESS_ERROR_OR_TIMEOUT';
  if (name in inventories) {
    try {
      const resultEvidence = discovery(name, 'vitest-v4-json', readFileSync(`/tmp/${name}.json`, 'utf8'), code);
      writeFileSync(`/evidence/${name}-discovery.json`, JSON.stringify(resultEvidence, null, 2) + '\n');
    } catch { code = 'FAILED_OR_INCOMPLETE_DISCOVERY'; }
  }
  record(name, code);
  return code === 0;
}
// C3 deliberately creates recent sessions; do not reset/delete/age DB rows to make
// C1 bootstrap tests pass. Wait for the real server rolling window to clear.
async function waitBootstrapWindow() {
  const observer = client('s0_guest_app', 's0_guest_app_fixture_only');
  await observer.connect();
  const deadline = Math.min(Date.now() + 65000, cutoff);
  try {
    while (Date.now() < deadline) {
      const { rows: [row] } = await observer.query(`SELECT count(*)::int AS recent,
        coalesce(ceil(extract(epoch FROM (max(created_at)+interval '60 seconds'-clock_timestamp()))),0)::int AS seconds
        FROM skillbot_s0.guest_sessions WHERE created_at>clock_timestamp()-interval '60 seconds'`);
      if (row.recent === 0) return;
      await new Promise(resolve => setTimeout(resolve, Math.min(1000, Math.max(10, row.seconds * 1000))));
    }
    throw new Error('C1 bootstrap rolling window did not clear before deadline');
  } finally { await observer.end(); }
}
function proxyGate() {
  const name = 'c3-vite-proxy';
  if (!inWindow()) { record(name, 'NOT_RUN_WINDOW_EXPIRED'); return; }
  const result = spawnSync('node', ['--test', '--test-concurrency=1',
    '--test-reporter=/ci/node-inventory-reporter.mjs', '--test-reporter-destination=/tmp/c3-vite-proxy.ndjson',
    'apps/web/test/c3-vite-proxy.test.mjs'], { env: integrationEnv, encoding: 'utf8',
    timeout: Math.min(120000, cutoff - Date.now()), maxBuffer: 10 * 1024 * 1024 });
  let code = result.status ?? 'PROCESS_ERROR_OR_TIMEOUT';
  try {
    const evidence = discovery(name, 'node22-testsstream', readFileSync('/tmp/c3-vite-proxy.ndjson', 'utf8'), code);
    writeFileSync(`/evidence/${name}-discovery.json`, JSON.stringify(evidence, null, 2) + '\n');
  } catch { code = 'FAILED_OR_INCOMPLETE_NODE_DISCOVERY'; }
  writeFileSync(`/evidence/${name}.txt`, sanitize((result.stdout ?? '') + (result.stderr ?? '')) + `\nexit=${result.status ?? 'PROCESS_ERROR_OR_TIMEOUT'}\ndiscovery=${code}\n`);
  record(name, code);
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
// Web/Vite/Playwright deliberately NOT_RUN in the bounded API/PG scope.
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
// Existing destructive baseline suite runs ONLY in a separate fresh PG container.
// Its reseeding/down/up must never populate/reset the C3 HTTP database.
const baseline = JSON.parse(readFileSync('/evidence/baseline-db-status.json', 'utf8'));
record('baseline-db', baseline['baseline-db']);
if (baseline['baseline-db'] === 0) {
  const granted = await gate('fixture-grants', async () => {
    // First and only schema application to the separate fresh C3/C2/C1 database.
    const init = spawnSync('npm', ['run', 'migrate', '--workspace', '@skillbot/database', '--', 'up'],
      { env: migration, encoding: 'utf8', timeout: Math.min(120000, cutoff - Date.now()), maxBuffer: 10 * 1024 * 1024 });
    writeFileSync('/evidence/schema-up.txt', sanitize((init.stdout ?? '') + (init.stderr ?? '')));
    assert.equal(init.status, 0, 'Fresh schema up failed');
    const owner = client('s0_migrator', 's0_disposable_fixture_only');
    await owner.connect();
    try {
      await owner.query('GRANT USAGE ON SCHEMA skillbot_s0 TO s0_guest_app, s0_guest_test');
      await owner.query('GRANT SELECT, INSERT, UPDATE ON skillbot_s0.guest_sessions TO s0_guest_app, s0_guest_test');
      await owner.query('GRANT USAGE ON SCHEMA skillbot_s0 TO s0_c2_probe');
      await owner.query(`GRANT SELECT ON skillbot_s0.guest_sessions, skillbot_s0.journeys,
        skillbot_s0.consent_receipts, skillbot_s0.attempts, skillbot_s0.evidence_records TO s0_c2_probe`);
      await owner.query('GRANT UPDATE (id) ON skillbot_s0.guest_sessions TO s0_c2_probe');
      // App/test identities stay domain-blind; only isolated probe SELECT + id-lock right.
    } finally { await owner.end(); }
  });
  if (granted) {
    const httpPassed = command('c3-real-db-http', ['exec', '--workspace', '@skillbot/api', '--', 'vitest', 'run',
      'src/integration/c3-real-db-http.spec.ts', '--reporter=default', '--reporter=json',
      '--outputFile=/tmp/c3-real-db-http.json'], integrationEnv);
    // No other real session allocator has run in this DB before C3's emptiness check.
    // Continue only after C3 succeeded and closed its contexts/pools.
    if (!httpPassed) throw new Error('C3 failed: C2/C1/D1 remain NOT_RUN');
    const ownerPassed = command('c2-real-owner-sql', ['exec', '--workspace', '@skillbot/api', '--', 'vitest', 'run',
      'src/integration/c2-real-owner-sql.spec.ts', '--reporter=default', '--reporter=json',
      '--outputFile=/tmp/c2-real-owner-sql.json'], integrationEnv);
    if (!ownerPassed) throw new Error('C2 original domain-blind ACL/42501 failed: C1/D1 remain NOT_RUN');
    await waitBootstrapWindow();
    const concurrencyPassed = command('c1-concurrency', ['exec', '--workspace', '@skillbot/api', '--', 'vitest', 'run',
      'src/guest-sessions/guest-session.postgres.spec.ts', '--reporter=default', '--reporter=json',
      '--outputFile=/tmp/c1-concurrency.json'], testEnv);
    if (!concurrencyPassed) throw new Error('C1 concurrency failed: D1 remains NOT_RUN');
    const privilegePassed = await gate('least-privilege', async () => {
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
    if (!privilegePassed) throw new Error('Original C1 negative ACL failed: D1 remains NOT_RUN');
    if (built) {
      const lifecyclePassed = await gate('c1-runtime-lifecycle', async () => {
        await waitBootstrapWindow();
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
      if (!lifecyclePassed) throw new Error('C1 lifecycle failed: D1 remains NOT_RUN');
      const healthPassed = await gate('health-regression', async () => {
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
      if (!healthPassed) throw new Error('Health regression failed: D1 remains NOT_RUN');
      // Do not expand ACLs merely because individual C-only SQL tests exited0.
      // All API compile/contract/unit/prior-phase evidence must already be numeric0.
      const prerequisites = Object.keys(status).filter(name => !['web-unit', 'c3-vite-proxy'].includes(name));
      assert(prerequisites.every(name => status[name] === 0), 'D1 prerequisite failed or NOT_RUN');
      // Separate technical observation from strict security acceptance. A complete
      // audit with findings stays nonzero/HOLD; invalid/missing audit still STOPs.
      // This does NOT grant execution permission or change the original cutoff.
      functionalAuditObservation();
      const ready = await gate('d1-fixture-acl', async () => {
        await prepareD1Fixture(client);
      });
      if (ready) command('d1-real-db-http', ['exec', '--workspace', '@skillbot/api', '--', 'vitest', 'run',
        'src/journeys/journey.postgres-http.spec.ts', '--reporter=default', '--reporter=json',
        '--outputFile=/tmp/d1-real-db-http.json'], { ...appEnv, D1_JOURNEY_TEST: 'DISPOSABLE_CI' });
    } else { record('c1-runtime-lifecycle','NOT_RUN_BUILD_FAILED'); record('health-regression','NOT_RUN_BUILD_FAILED'); }
  } else { record('c1-concurrency','NOT_RUN_GRANTS_FAILED'); record('least-privilege','NOT_RUN_GRANTS_FAILED'); }
} else { record('fixture-grants','NOT_RUN_BASELINE_DB_FAILED'); record('c1-concurrency','NOT_RUN_BASELINE_DB_FAILED'); }
clearTimeout(expiry);
if (Object.values(status).some(code=>code!==0)) process.exitCode=1;
