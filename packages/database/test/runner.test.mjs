import { test } from 'node:test';
import assert from 'node:assert/strict';
import { connectionConfig, loadMigration, migrate } from '../src/runner.mjs';

const env = { CI:'true', GITHUB_ACTIONS:'true', S0_DB_EXECUTION:'DISPOSABLE_CI', S0_PGHOST:'127.0.0.1', S0_PGPORT:'5432', S0_PGDATABASE:'skillbot_s0_ci', S0_PGUSER:'s0_migrator', S0_PGPASSWORD:'ci_fixture_only' };
test('runner fails closed before any connection, ignores local PG defaults', () => {
  assert.throws(() => connectionConfig({ PGDATABASE:'skillbot_s0_dev' }), /locked/);
  for (const [key,value] of Object.entries({ S0_PGDATABASE:'skillbot_s0_dev', S0_PGUSER:'postgres', S0_PGHOST:'localhost', S0_PGPASSWORD:'', CI:'false', GITHUB_ACTIONS:'false' })) assert.throws(() => connectionConfig({...env,[key]:value}));
  assert.equal(connectionConfig(env).database, 'skillbot_s0_ci');
});
test('ordered baseline is schema-only, checksummed, non-cascading, corrected lease', async () => {
  const m = await loadMigration();
  assert.match(m.checksum,/^[a-f0-9]{64}$/);
  assert.equal((m.up.match(/CREATE TABLE /g)??[]).length,8);
  assert.doesNotMatch(m.up,/\bINSERT INTO\b|\bCREATE ROLE\b|\bGRANT\b|\bCREATE DATABASE\b/i);
  assert.doesNotMatch(m.down.replace(/--[^\n]*/g,''),/CASCADE/i);
  assert.match(m.up,/lease_expires_at > leased_at/);
  assert.doesNotMatch(m.up,/lease_expires_at > updated_at/);
});
test('runner transaction rolls back on DDL failure', async () => {
  const calls=[];
  const fake={async query(sql){calls.push(sql); if(sql.includes('FROM pg_namespace'))return {rows:[]}; if(sql==='broken')throw Error('injected'); return {rows:[]};}};
  await assert.rejects(migrate(fake,'up',{version:'test',checksum:'0'.repeat(64),up:'broken',down:''}),/injected/);
  assert.equal(calls[0],'BEGIN'); assert.equal(calls.at(-1),'ROLLBACK');
  assert(calls.indexOf('SELECT pg_advisory_xact_lock($1)') < calls.findIndex(c=>c.includes('FROM pg_namespace')));
});
