import { spawnSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { inWindow, sanitize, cutoff } from './evidence.mjs';
if (!inWindow()) throw new Error('Execution window expired');
const result = spawnSync('npm', ['ci', '--ignore-scripts', '--no-audit', '--no-fund'], {
  encoding: 'utf8', timeout: Math.min(240000, cutoff - Date.now()), maxBuffer: 10 * 1024 * 1024,
});
writeFileSync('/evidence/install.txt', sanitize((result.stdout ?? '') + (result.stderr ?? '')) + `\nexit=${result.status ?? 'PROCESS_ERROR_OR_TIMEOUT'}\n`);
const code = result.status ?? 'PROCESS_ERROR_OR_TIMEOUT';
writeFileSync('/evidence/install-status.json', JSON.stringify({ install: code }) + '\n');
// Never retry with lifecycle scripts. Missing native/postinstall artifacts => FAIL/STOP.
if (code !== 0) process.exitCode = 1;
