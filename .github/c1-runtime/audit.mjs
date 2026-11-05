import { spawnSync } from 'node:child_process';
import { writeFileSync, readFileSync } from 'node:fs';

const status = {};
for (const [name, args] of [
  ['full', ['audit', '--json']],
  ['production', ['audit', '--omit=dev', '--json']],
  ['tree', ['ls', 'vitest', 'tinypool', '@vitest/mocker', 'eslint', 'minimatch', 'typescript-eslint', '@nestjs/platform-express', 'multer', '--all']],
]) {
  const result = spawnSync('npm', args, { encoding: 'utf8', timeout: 180000, maxBuffer: 10 * 1024 * 1024 });
  writeFileSync(`/evidence/${name}.${name === 'tree' ? 'txt' : 'json'}`, result.stdout ?? '');
  writeFileSync(`/evidence/${name}-stderr.txt`, result.stderr ?? '');
  status[name] = result.status ?? 'PROCESS_ERROR_OR_TIMEOUT';
}
try {
  const full = JSON.parse(readFileSync('/evidence/full.json', 'utf8'));
  const production = JSON.parse(readFileSync('/evidence/production.json', 'utf8'));
  status.fullCounts = full.metadata.vulnerabilities;
  status.productionCounts = production.metadata.vulnerabilities;
  status.productionClear = status.production === 0 && production.auditReportVersion === 2 &&
    production.metadata.vulnerabilities.total === 0;
  // Nonzero full audit is reported as unresolved, not reclassified as PASS.
  console.log('Fresh full audit (exit/counts):', status.full, status.fullCounts);
  console.log('Fresh production audit (exit/counts):', status.production, status.productionCounts);
} catch {
  status.productionClear = false;
  status.parseError = true;
}
writeFileSync('/evidence/audit-status.json', JSON.stringify(status, null, 2) + '\n');
if (!status.productionClear || status.tree !== 0 || status.parseError || ![0, 1].includes(status.full)) process.exitCode = 1;
