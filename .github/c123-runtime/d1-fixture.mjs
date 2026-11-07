// CONFIG-only disposable PG17 ACL transition. No application imports or new schema.
// Called ONLY after C3->C2(original42501)->C1 original ACL/lifecycle prerequisites.
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { randomBytes, randomUUID, createHash } from 'node:crypto';
import { inWindow } from './evidence.mjs';

const insertColumns = ['id', 'owner_session_id', 'entry_path', 'input_kind', 'input_text', 'created_at', 'updated_at'];
const updateColumns = ['selected_skill_id', 'selected_skill_revision', 'target_selection_id', 'updated_at'];
const domainReads = ['journeys', 'selected_skill_refs', 'target_selections'];

async function identity(connection, expected) {
  const { rows: [row] } = await connection.query(`SELECT current_database() AS db,current_user AS usr,
    current_setting('server_version_num')::int AS version,rolsuper,rolcreatedb,rolcreaterole,rolbypassrls,rolreplication,
    has_database_privilege(current_user,current_database(),'CREATE') AS db_create,
    (SELECT count(*)::int FROM pg_auth_members WHERE member=(SELECT oid FROM pg_roles WHERE rolname=current_user)) AS memberships
    FROM pg_roles WHERE rolname=current_user`);
  assert.equal(row.db, 'skillbot_s0_ci'); assert.equal(row.usr, expected);
  assert(row.version >= 170000 && row.version < 180000);
  for (const flag of ['rolsuper', 'rolcreatedb', 'rolcreaterole', 'rolbypassrls', 'rolreplication']) assert.equal(row[flag], false);
  assert.equal(row.memberships, 0, 'Unexpected inherited authority');
  assert.equal(row.db_create, expected === 's0_migrator');
  return { role: expected, pg17: true, nonPrivileged: true, memberships: 0 };
}

async function expandedRoleLifecycle(client) {
  // Real D1 writes after real C1 rotation/revocation/expiry under EXPANDED role.
  // Fixed closed repository operations only; setup may seed synthetic guest rows.
  const setup = client('s0_migrator', 's0_disposable_fixture_only');
  const app = client('s0_guest_app', 's0_guest_app_fixture_only');
  const { createRequire } = await import('node:module');
  const require = createRequire('/work/package.json');
  require('reflect-metadata');
  const { JourneyRepository } = require('/work/apps/api/dist/journeys/journey.repository.js');
  const { SyntheticFixtureResolver } = require('/work/apps/api/dist/fixtures/synthetic-fixture.resolver.js');
  const { GuestSessionRepository } = require('/work/apps/api/dist/guest-sessions/guest-session.repository.js');
  const { issueContext, requestContext } = require('/work/apps/api/dist/authorization/authorization-context.js');
  const db = { acquire: async () => ({ query: (sql, values) => app.query(sql, values), release() {} }) };
  try {
    await setup.connect(); await app.connect();
    const repo = new JourneyRepository(db, new SyntheticFixtureResolver());
    const c1 = new GuestSessionRepository(db);
    for (const transition of ['rotate', 'revoke', 'expire']) {
      const token = randomBytes(32), digest = createHash('sha256').update(token.toString('base64url')).digest(), owner = randomUUID();
      const { rows: [row] } = await setup.query(`INSERT INTO skillbot_s0.guest_sessions(id,token_digest,created_at,updated_at,expires_at)
        VALUES($1,$2,clock_timestamp()-interval '120s',clock_timestamp(),clock_timestamp()+interval '60s') RETURNING expires_at`, [owner, digest]);
      const request = {}; issueContext(request, { ownerId: owner, digest, expiresAt: row.expires_at.toISOString(), mutation: true });
      const context = requestContext(request);
      const journey = await repo.execute(context, { kind: 'create', intent: { entryPath: 'A', intent: 'meeting' } });
      if (transition === 'rotate') assert(await c1.rotate(digest, randomBytes(32)));
      else if (transition === 'revoke') assert(await c1.revoke(digest));
      else await setup.query('UPDATE skillbot_s0.guest_sessions SET expires_at=clock_timestamp() WHERE id=$1', [owner]);
      const { rows: [before] } = await setup.query('SELECT count(*)::int AS n FROM skillbot_s0.journeys WHERE owner_session_id=$1', [owner]);
      for (const operation of [{ kind: 'create', intent: { entryPath: 'A', intent: 'meeting' } },
        { kind: 'select', id: journey.id, selectedSkill: { fixture: true, id: 'fixture:meeting-notes', revision: 'd1-v1' },
          target: { fixture: true, product: 'S0_MOCK', surface: 'TEST_SURFACE', method: 'MOCK' } }]) {
        let status; try { await repo.execute(context, operation); } catch (error) { status = error.getStatus?.(); }
        assert.equal(status, 401, 'Expanded-role stale D1 write must deny');
      }
      const { rows: [after] } = await setup.query('SELECT count(*)::int AS n FROM skillbot_s0.journeys WHERE owner_session_id=$1', [owner]);
      assert.equal(after.n, before.n);
      const { rows: [stored] } = await setup.query('SELECT selected_skill_id FROM skillbot_s0.journeys WHERE id=$1', [journey.id]);
      assert.equal(stored.selected_skill_id, null);
    }
    return { rotated: true, revoked: true, expired: true, staleCreateSelect401: 6, noExtraJourneyOrSelection: true };
  } finally { await app.end(); await setup.end(); }
}

async function d1RevokeInterleaving(client) {
  const { createRequire } = await import('node:module');
  const require = createRequire('/work/package.json');
  const { JourneyRepository } = require('/work/apps/api/dist/journeys/journey.repository.js');
  const { SyntheticFixtureResolver } = require('/work/apps/api/dist/fixtures/synthetic-fixture.resolver.js');
  const { GuestSessionRepository } = require('/work/apps/api/dist/guest-sessions/guest-session.repository.js');
  const { issueContext, requestContext } = require('/work/apps/api/dist/authorization/authorization-context.js');
  const setup = client('s0_migrator', 's0_disposable_fixture_only');
  const first = client('s0_guest_app', 's0_guest_app_fixture_only');
  const second = client('s0_guest_app', 's0_guest_app_fixture_only');
  let release; const barrier = new Promise(resolve => { release = resolve; });
  let entered; const held = new Promise(resolve => { entered = resolve; });
  let pending, revoking;
  try {
    await setup.connect(); await first.connect(); await second.connect();
    const digest = randomBytes(32), owner = randomUUID();
    const { rows: [row] } = await setup.query(`INSERT INTO skillbot_s0.guest_sessions(id,token_digest,created_at,updated_at,expires_at)
      VALUES($1,$2,clock_timestamp()-interval '120s',clock_timestamp(),clock_timestamp()+interval '60s') RETURNING expires_at`, [owner, digest]);
    const a = (await first.query('SELECT pg_backend_pid() AS pid')).rows[0].pid;
    const b = (await second.query('SELECT pg_backend_pid() AS pid')).rows[0].pid;
    let heldOnce = false;
    const protectedDb = { acquire: async () => ({ query: async (sql, values) => {
      if (sql === 'COMMIT' && !heldOnce) { heldOnce = true; entered(); await barrier; }
      return first.query(sql, values);
    }, release() {} }) };
    // Only widen C1 observation timeout on this synthetic adapter to observe PG's
    // blocker relation. Do not change C1/D1 production SQL, results or lock order.
    const waiterDb = { acquire: async () => ({ query: (sql, values) => second.query(
      sql === "SET LOCAL lock_timeout = '250ms'" ? "SET LOCAL lock_timeout = '5s'" : sql, values), release() {} }) };
    const request = {}; issueContext(request, { ownerId: owner, digest, expiresAt: row.expires_at.toISOString(), mutation: true });
    const repo = new JourneyRepository(protectedDb, new SyntheticFixtureResolver());
    pending = repo.execute(requestContext(request), { kind: 'create', intent: { entryPath: 'A', intent: 'meeting' } }).then(value => ({ value }), error => ({ error }));
    let timer;
    try { await Promise.race([held, new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('D1 barrier timeout')), 1500); })]); }
    finally { clearTimeout(timer); }
    revoking = new GuestSessionRepository(waiterDb).revoke(digest).then(value => ({ value }), error => ({ error }));
    let observed = false; const deadline = Date.now() + 1000;
    while (Date.now() < deadline && inWindow()) {
      const { rows: [r] } = await setup.query('SELECT $1::int=ANY(pg_blocking_pids($2::int)) AS blocked', [a, b]);
      if (r.blocked) { observed = true; break; }
    }
    assert(observed, 'Expected C1 revoke waiting behind D1 digest lock');
    release();
    const created = await pending, revoked = await revoking;
    assert(!created.error && created.value?.id); assert(!revoked.error && revoked.value?.ownerId === owner);
    let status; try { await repo.execute(requestContext(request), { kind: 'create', intent: { entryPath: 'A', intent: 'meeting' } }); }
    catch (error) { status = error.getStatus?.(); }
    assert.equal(status, 401);
    const { rows: [count] } = await setup.query('SELECT count(*)::int AS n FROM skillbot_s0.journeys WHERE owner_session_id=$1', [owner]);
    assert.equal(count.n, 1);
    return { pgBlockObserved: true, d1CommitThenRevoke: true, staleD1Write401: true, journeyCount: 1 };
  } finally {
    release(); await Promise.all([pending, revoking]);
    await first.end(); await second.end(); await setup.end();
  }
}

async function effectiveAcl(app, expanded) {
  // Effective privilege functions include role/PUBLIC grants. Reject extra schemas,
  // table-level rights and hidden column-level rights, not merely GRANT text.
  const schemas = await app.query(`SELECT nspname,has_schema_privilege(current_user,oid,'CREATE') AS can_create,
    has_schema_privilege(current_user,oid,'USAGE') AS can_use FROM pg_namespace
    WHERE nspname NOT LIKE 'pg_%' AND nspname<>'information_schema' ORDER BY nspname`);
  assert.deepEqual(schemas.rows.map(r => r.nspname), ['public', 'skillbot_s0']);
  for (const row of schemas.rows) { assert.equal(row.can_create, false); assert.equal(row.can_use, row.nspname === 'skillbot_s0'); }
  const tables = await app.query(`SELECT c.oid,n.nspname,c.relname FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
    WHERE n.nspname IN ('public','skillbot_s0') AND c.relkind IN ('r','p','v','m','f') ORDER BY n.nspname,c.relname`);
  const expected = ['unrelated_sentinel', 'attempts', 'consent_receipts', 'evidence_records', 'guest_sessions',
    'journeys', 'migration_history', 'outbox_events', 'selected_skill_refs', 'target_selections'];
  assert.deepEqual(tables.rows.map(r => r.relname), expected, 'Unexpected fixture objects');
  let columnsChecked = 0;
  for (const table of tables.rows) {
    for (const privilege of ['SELECT', 'INSERT', 'UPDATE', 'DELETE', 'TRUNCATE', 'REFERENCES', 'TRIGGER', 'MAINTAIN']) {
      const guest = table.nspname === 'skillbot_s0' && table.relname === 'guest_sessions';
      const allowed = (guest && ['SELECT', 'INSERT', 'UPDATE'].includes(privilege)) ||
        (expanded && table.nspname === 'skillbot_s0' && domainReads.includes(table.relname) && privilege === 'SELECT');
      const { rows: [r] } = await app.query('SELECT has_table_privilege(current_user,$1::oid,$2) AS allowed', [table.oid, privilege]);
      assert.equal(r.allowed, allowed, 'Unexpected effective table privilege');
    }
    const columns = await app.query('SELECT attname FROM pg_attribute WHERE attrelid=$1 AND attnum>0 AND NOT attisdropped ORDER BY attnum', [table.oid]);
    for (const column of columns.rows) for (const privilege of ['SELECT', 'INSERT', 'UPDATE', 'REFERENCES']) {
      const guest = table.nspname === 'skillbot_s0' && table.relname === 'guest_sessions';
      const journey = expanded && table.nspname === 'skillbot_s0' && table.relname === 'journeys';
      const allowed = (guest && ['SELECT', 'INSERT', 'UPDATE'].includes(privilege)) ||
        (expanded && table.nspname === 'skillbot_s0' && domainReads.includes(table.relname) && privilege === 'SELECT') ||
        (journey && privilege === 'INSERT' && insertColumns.includes(column.attname)) ||
        (journey && privilege === 'UPDATE' && updateColumns.includes(column.attname));
      const { rows: [r] } = await app.query('SELECT has_column_privilege(current_user,$1::oid,$2,$3) AS allowed', [table.oid, column.attname, privilege]);
      assert.equal(r.allowed, allowed, 'Unexpected effective column privilege'); columnsChecked++;
    }
  }
  return { tablesChecked: tables.rows.length, columnsChecked, effectiveAclExact: true };
}

async function deny(app, statements) {
  await app.query('BEGIN'); let checked = 0;
  try {
    for (const sql of statements) {
      await app.query('SAVEPOINT denial'); let code;
      try { await app.query(sql); } catch (error) { code = error.code; }
      await app.query('ROLLBACK TO SAVEPOINT denial');
      assert.equal(code, '42501', 'Expected real PostgreSQL ACL denial'); checked++;
    }
  } finally { await app.query('ROLLBACK'); }
  return checked;
}

export async function prepareD1Fixture(client) {
  assert(inWindow(), 'Original cutoff expired');
  const setup = client('s0_migrator', 's0_disposable_fixture_only');
  const app = client('s0_guest_app', 's0_guest_app_fixture_only');
  try {
    await setup.connect(); await app.connect();
    const identities = [await identity(setup, 's0_migrator'), await identity(app, 's0_guest_app')];
    const before = await effectiveAcl(app, false);
    const originalDenials = await deny(app, ['SELECT * FROM skillbot_s0.journeys',
      'SELECT * FROM skillbot_s0.selected_skill_refs', 'SELECT * FROM skillbot_s0.target_selections']);
    // No default privilege surprise or PUBLIC authority on this fixture's user objects.
    const defaults = await setup.query('SELECT count(*)::int AS n FROM pg_default_acl');
    assert.equal(defaults.rows[0].n, 0, 'Unexpected default privileges');
    const publicAcl = await setup.query(`SELECT count(*)::int AS n FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace,
      LATERAL aclexplode(coalesce(c.relacl,acldefault('r',c.relowner))) a
      WHERE n.nspname IN ('public','skillbot_s0') AND a.grantee=0`);
    assert.equal(publicAcl.rows[0].n, 0, 'Unexpected PUBLIC table authority');
    assert(inWindow(), 'Original cutoff expired');
    await setup.query('BEGIN');
    try {
      await setup.query("SET LOCAL lock_timeout='250ms'"); await setup.query("SET LOCAL statement_timeout='1s'");
      // EXACT Architect-approved transition; never table-level INSERT/UPDATE.
      await setup.query('GRANT SELECT ON skillbot_s0.journeys,skillbot_s0.selected_skill_refs,skillbot_s0.target_selections TO s0_guest_app');
      await setup.query(`GRANT INSERT (id,owner_session_id,entry_path,input_kind,input_text,created_at,updated_at) ON skillbot_s0.journeys TO s0_guest_app`);
      await setup.query(`GRANT UPDATE (selected_skill_id,selected_skill_revision,target_selection_id,updated_at) ON skillbot_s0.journeys TO s0_guest_app`);
      // Existing D1 suite owns actual seeding (migrator) with ON CONFLICT. Do not
      // duplicate its two random guest rows or mutate C2's fixed immutable target.
      const skills = await setup.query(`SELECT id FROM skillbot_s0.selected_skill_refs WHERE id IN ('fixture:meeting-notes','fixture:table-review')`);
      assert.equal(skills.rowCount, 0, 'D1 fixture identity collision');
      const targets = await setup.query(`SELECT id,fixture,product,surface,method FROM skillbot_s0.target_selections`);
      assert.equal(targets.rowCount, 1, 'Expected existing C2 target');
      assert.deepEqual({ ...targets.rows[0], id: undefined }, { id: undefined, fixture: true, product: 'S0_MOCK', surface: 'TEST_SURFACE', method: 'MOCK' });
      await setup.query('COMMIT');
    } catch (error) { await setup.query('ROLLBACK'); throw error; }
    const after = await effectiveAcl(app, true);
    const forbidden = [
      'SELECT * FROM skillbot_s0.consent_receipts', 'SELECT * FROM skillbot_s0.attempts',
      'SELECT * FROM skillbot_s0.evidence_records', 'SELECT * FROM skillbot_s0.outbox_events',
      'SELECT * FROM skillbot_s0.migration_history', 'SELECT * FROM public.unrelated_sentinel',
      'INSERT INTO skillbot_s0.selected_skill_refs SELECT * FROM skillbot_s0.selected_skill_refs WHERE false',
      'UPDATE skillbot_s0.selected_skill_refs SET revision=revision WHERE false', 'DELETE FROM skillbot_s0.selected_skill_refs WHERE false',
      'INSERT INTO skillbot_s0.target_selections SELECT * FROM skillbot_s0.target_selections WHERE false',
      'UPDATE skillbot_s0.target_selections SET method=method WHERE false', 'DELETE FROM skillbot_s0.target_selections WHERE false',
      'UPDATE skillbot_s0.journeys SET owner_session_id=owner_session_id WHERE false',
      'UPDATE skillbot_s0.journeys SET input_text=input_text WHERE false',
      'INSERT INTO skillbot_s0.journeys(selected_skill_id) VALUES(NULL)',
      'DELETE FROM skillbot_s0.journeys WHERE false', 'TRUNCATE skillbot_s0.journeys',
      'CREATE TABLE skillbot_s0.d1_forbidden(id int)', 'CREATE TABLE public.d1_forbidden(id int)',
      'ALTER TABLE skillbot_s0.journeys ADD COLUMN d1_forbidden int', 'DROP TABLE skillbot_s0.journeys',
    ];
    const expandedDenials = await deny(app, forbidden);
    // Positive FOR UPDATE under exact column UPDATE grants; all rolled back.
    await app.query('BEGIN');
    try {
      assert((await app.query('SELECT id FROM skillbot_s0.guest_sessions LIMIT 1 FOR UPDATE')).rowCount === 1);
      assert((await app.query('SELECT id FROM skillbot_s0.journeys LIMIT 1 FOR UPDATE')).rowCount === 1);
    } finally { await app.query('ROLLBACK'); }
    const lifecycle = await expandedRoleLifecycle(client);
    const interleaving = await d1RevokeInterleaving(client);
    assert(inWindow(), 'Original cutoff expired');
    writeFileSync('/evidence/d1-acl-identity.json', JSON.stringify({ scope: 'DISPOSABLE_D1_ONLY', identities,
      before, after, lifecycle, interleaving, originalDenials, expandedDenials, expected42501: true, defaultAclEmpty: true,
      publicTableAclEmpty: true, forUpdateGuestAndJourney: true, seedAuthority: 'MIGRATOR_ONLY_NO_RUNTIME_CATALOGUE_WRITES',
      d1FixtureCollision: false, existingC2TargetValidated: true }, null, 2) + '\n');
  } finally { await app.end(); await setup.end(); }
}
