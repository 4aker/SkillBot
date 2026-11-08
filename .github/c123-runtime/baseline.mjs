// Separate disposable PG17 instance: the unchanged S0-B integration suite performs
// down/up/reseed. Never run it in the C3/C2/C1 database whose empty precondition matters.
import { spawnSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { inWindow, cutoff, sanitize } from './evidence.mjs';
const env = { ...process.env, CI: 'true', GITHUB_ACTIONS: 'true', npm_config_ignore_scripts: 'true', npm_config_offline: 'true',
  S0_DB_EXECUTION: 'DISPOSABLE_CI', S0_PGHOST: '127.0.0.1', S0_PGPORT: '5432', S0_PGDATABASE: 'skillbot_s0_ci',
  S0_PGUSER: 's0_migrator', S0_PGPASSWORD: 's0_disposable_fixture_only' };
let code = 'NOT_RUN_WINDOW_EXPIRED';
if (inWindow()) {
  const result = spawnSync('npm', ['run', 'test:integration', '--workspace', '@skillbot/database'],
    { env, encoding: 'utf8', timeout: Math.min(240000, cutoff - Date.now()), maxBuffer: 10 * 1024 * 1024 });
  code = result.status ?? 'PROCESS_ERROR_OR_TIMEOUT';
  writeFileSync('/evidence/baseline-db.txt', sanitize((result.stdout ?? '') + (result.stderr ?? '')) + `\nexit=${code}\n`);
}
writeFileSync('/evidence/baseline-db-status.json', JSON.stringify({ 'baseline-db': code }) + '\n');
if (code !== 0) process.exitCode = 1;
