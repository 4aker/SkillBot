import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import pg from 'pg';
import { isDeepStrictEqual } from 'node:util';

export const LOCK_KEY = 150002;
const root = new URL('../migrations/', import.meta.url);
const digest = text => createHash('sha256').update(text.replace(/\r\n/g, '\n')).digest('hex');
export async function loadMigration() {
  const up = await readFile(new URL('001_s0.up.sql', root), 'utf8');
  const down = await readFile(new URL('001_s0.down.sql', root), 'utf8');
  return { version: '001_s0', up, down, checksum: digest(up + '\n--DOWN--\n' + down) };
}

// No dotenv, DATABASE_URL, implicit PG defaults or local production/dev target.
export function connectionConfig(env = process.env) {
  if (env.S0_DB_EXECUTION !== 'DISPOSABLE_CI' || env.CI !== 'true' || env.GITHUB_ACTIONS !== 'true') {
    throw new Error('DB execution locked: only explicitly opted-in disposable GitHub CI is supported');
  }
  if (env.S0_PGDATABASE !== 'skillbot_s0_ci' || env.S0_PGUSER !== 's0_migrator' || env.S0_PGHOST !== '127.0.0.1' || !env.S0_PGPASSWORD || !/^\d+$/.test(env.S0_PGPORT ?? '')) {
    throw new Error('Explicit isolated S0 CI connection required; local development DB is forbidden');
  }
  return { host: env.S0_PGHOST, port: Number(env.S0_PGPORT), database: env.S0_PGDATABASE, user: env.S0_PGUSER, password: env.S0_PGPASSWORD, connectionTimeoutMillis: 5000 };
}
export async function connectDisposable(env = process.env) {
  const client = new pg.Client(connectionConfig(env));
  await client.connect();
  try {
    const { rows: [r] } = await client.query(`SELECT current_database() AS db, current_user AS usr, current_setting('server_version_num')::int AS version, rolsuper, rolcreatedb, rolcreaterole FROM pg_roles WHERE rolname=current_user`);
    if (r.db !== 'skillbot_s0_ci' || r.usr !== 's0_migrator' || r.version < 170000 || r.version >= 180000 || r.rolsuper || r.rolcreatedb || r.rolcreaterole) throw new Error('Restricted PostgreSQL 17 CI identity required');
    return client;
  } catch (error) { await client.end(); throw error; }
}

// Stable semantic catalogue, not OIDs; includes functions, triggers, indexes,
// constraints, columns/defaults, RLS/ACL flags and extra namespace objects.
export async function schemaSnapshot(client) {
  const { rows } = await client.query(`
    SELECT 'relation' AS kind,c.relname AS name,jsonb_build_object('kind',c.relkind,'owner',pg_get_userbyid(c.relowner),'rls',c.relrowsecurity,'forceRls',c.relforcerowsecurity,'acl',c.relacl::text) AS definition FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='skillbot_s0'
    UNION ALL SELECT 'column',c.relname||'.'||a.attname,jsonb_build_object('type',format_type(a.atttypid,a.atttypmod),'nn',a.attnotnull,'default',pg_get_expr(d.adbin,d.adrelid),'collation',co.collname,'identity',a.attidentity,'generated',a.attgenerated) FROM pg_attribute a JOIN pg_class c ON c.oid=a.attrelid JOIN pg_namespace n ON n.oid=c.relnamespace LEFT JOIN pg_attrdef d ON d.adrelid=c.oid AND d.adnum=a.attnum LEFT JOIN pg_collation co ON co.oid=a.attcollation WHERE n.nspname='skillbot_s0' AND a.attnum>0 AND NOT a.attisdropped
    UNION ALL SELECT 'constraint',c.relname||'.'||k.conname,jsonb_build_object('definition',pg_get_constraintdef(k.oid),'validated',k.convalidated) FROM pg_constraint k JOIN pg_class c ON c.oid=k.conrelid JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='skillbot_s0'
    UNION ALL SELECT 'index',indexname,to_jsonb(indexdef) FROM pg_indexes WHERE schemaname='skillbot_s0'
    UNION ALL SELECT 'trigger',c.relname||'.'||t.tgname,jsonb_build_object('definition',pg_get_triggerdef(t.oid),'enabled',t.tgenabled) FROM pg_trigger t JOIN pg_class c ON c.oid=t.tgrelid JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='skillbot_s0' AND NOT t.tgisinternal
    UNION ALL SELECT 'function',p.proname||'('||pg_get_function_identity_arguments(p.oid)||')',jsonb_build_object('definition',pg_get_functiondef(p.oid),'acl',p.proacl::text) FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='skillbot_s0'
    UNION ALL SELECT 'type',t.typname,to_jsonb(t.typtype::text) FROM pg_type t JOIN pg_namespace n ON n.oid=t.typnamespace WHERE n.nspname='skillbot_s0'
    UNION ALL SELECT 'schema',n.nspname,jsonb_build_object('owner',pg_get_userbyid(n.nspowner),'acl',n.nspacl::text) FROM pg_namespace n WHERE n.nspname='skillbot_s0'
    ORDER BY kind,name`);
  return rows;
}
const same = isDeepStrictEqual;

export async function migrate(client, direction, migration) {
  if (!['up', 'down', 'status'].includes(direction)) throw new Error('Direction must be up, down or status');
  const m = migration ?? await loadMigration();
  await client.query('BEGIN');
  try {
    await client.query("SET LOCAL search_path = pg_catalog");
    await client.query("SET LOCAL lock_timeout = '5s'");
    await client.query("SET LOCAL statement_timeout = '20s'");
    await client.query('SELECT pg_advisory_xact_lock($1)', [LOCK_KEY]);
    const { rows: [ns] } = await client.query("SELECT nspowner=current_user::regrole AS owned FROM pg_namespace WHERE nspname='skillbot_s0'");
    if (!ns) {
      if (direction !== 'up') { await client.query('COMMIT'); return 'empty'; }
      await client.query('CREATE SCHEMA skillbot_s0');
      await client.query(`CREATE TABLE skillbot_s0.migration_history (version text PRIMARY KEY, checksum text NOT NULL CHECK (checksum ~ '^[a-f0-9]{64}$'), applied_at timestamptz NOT NULL CHECK (isfinite(applied_at)), schema_snapshot jsonb NOT NULL)`);
      await client.query(m.up);
      const snapshot = await schemaSnapshot(client);
      await client.query('INSERT INTO skillbot_s0.migration_history VALUES ($1,$2,clock_timestamp(),$3)', [m.version,m.checksum,JSON.stringify(snapshot)]);
      await client.query('COMMIT');
      return 'applied';
    }
    if (!ns.owned) throw new Error('Schema ownership collision');
    const history = await client.query('SELECT version,checksum,schema_snapshot FROM skillbot_s0.migration_history');
    if (history.rows.length !== 1 || history.rows[0].version !== m.version || history.rows[0].checksum !== m.checksum) throw new Error('Migration history/checksum collision');
    if (!same(await schemaSnapshot(client), history.rows[0].schema_snapshot)) throw new Error('Schema drift detected; no DDL performed');
    if (direction !== 'down') { await client.query('COMMIT'); return 'current'; }
    await client.query(m.down);
    await client.query('DROP TABLE skillbot_s0.migration_history');
    await client.query('DROP SCHEMA skillbot_s0'); // RESTRICT: unexpected objects/dependencies stop & roll back.
    await client.query('COMMIT');
    return 'removed';
  } catch (error) { await client.query('ROLLBACK'); throw error; }
}
