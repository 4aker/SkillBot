import { spawnSync } from 'node:child_process';
import { writeFileSync, readFileSync } from 'node:fs';
import { inWindow, sanitize, cutoff } from './evidence.mjs';

const status = {};
for (const [name, args] of [
  ['full', ['audit', '--json']],
  ['production', ['audit', '--omit=dev', '--json']],
  ['tree', ['ls', 'vitest', 'tinypool', '@vitest/mocker', 'eslint', 'minimatch', 'typescript-eslint', '@nestjs/platform-express', 'multer', '--all']],
]) {
  if (!inWindow()) { status[name] = 'NOT_RUN_WINDOW_EXPIRED'; continue; }
  const result = spawnSync('npm', args, { encoding: 'utf8', timeout: Math.min(180000, cutoff - Date.now()), maxBuffer: 10 * 1024 * 1024 });
  // Audit JSON retains advisory IDs/ranges/counts; no credentials reach this container.
  writeFileSync(`/evidence/${name}.${name === 'tree' ? 'txt' : 'json'}`, name === 'tree' ? sanitize(result.stdout ?? '') : (result.stdout ?? ''));
  writeFileSync(`/evidence/${name}-stderr.txt`, sanitize(result.stderr ?? ''));
  status[name] = result.status ?? 'PROCESS_ERROR_OR_TIMEOUT';
}
try {
  const full = JSON.parse(readFileSync('/evidence/full.json', 'utf8'));
  const production = JSON.parse(readFileSync('/evidence/production.json', 'utf8'));
  status.fullCounts = full.metadata.vulnerabilities;
  status.productionCounts = production.metadata.vulnerabilities;
  const clear = (report) => report.auditReportVersion === 2 &&
    report.vulnerabilities && Object.keys(report.vulnerabilities).length === 0 &&
    ['info', 'low', 'moderate', 'high', 'critical', 'total'].every(
      severity => report.metadata?.vulnerabilities?.[severity] === 0,
    );
  status.productionClear = status.production === 0 && clear(production);
  // No implicit exception/allowlist: ANY unresolved full finding blocks security PASS.
  // New/changed feed findings cannot be accepted merely because production is clear.
  status.fullClear = status.full === 0 && clear(full);
  status.securityDisposition = status.fullClear && status.productionClear
    ? 'CLEAR' : 'HOLD_PRODUCT_LEAD_DISPOSITION_REQUIRED';
  console.log('Fresh full audit (exit/counts):', status.full, status.fullCounts);
  console.log('Fresh production audit (exit/counts):', status.production, status.productionCounts);
} catch {
  status.productionClear = false;
  status.fullClear = false;
  status.securityDisposition = 'HOLD_INVALID_AUDIT_EVIDENCE';
  status.parseError = true;
}
writeFileSync('/evidence/audit-status.json', JSON.stringify(status, null, 2) + '\n');
if (status.fullClear !== true || status.productionClear !== true || status.tree !== 0 || status.parseError) process.exitCode = 1;
