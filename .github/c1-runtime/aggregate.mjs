import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Deliberately independent of a worker-reported all-values-zero shortcut.
const required = [
  'lint', 'typecheck', 'unit', 'test-source-typecheck', 'build', 'baseline-db',
  'fixture-grants', 'c1-concurrency', 'least-privilege', 'c1-runtime-lifecycle', 'health-regression',
];
function object(value) {
  assert(value !== null && typeof value === 'object' && !Array.isArray(value), 'Expected result object');
}
function zeroCounts(value) {
  object(value);
  const keys = ['info', 'low', 'moderate', 'high', 'critical', 'total'];
  assert.deepEqual(Object.keys(value).sort(), [...keys].sort(), 'Incomplete audit counts');
  for (const key of keys) assert.equal(value[key], 0, `Unresolved audit severity ${key}`);
}
const audit = JSON.parse(readFileSync('/evidence/audit-status.json', 'utf8'));
const verification = JSON.parse(readFileSync('/evidence/verification-status.json', 'utf8'));
object(audit); object(verification);
console.log({ audit, verification });
assert.deepEqual(Object.keys(verification).sort(), [...required].sort(), 'Missing/unknown verification gate');
for (const gate of required) {
  assert.equal(typeof verification[gate], 'number', `Non-numeric gate ${gate}`);
  assert.equal(verification[gate], 0, `Failed/unexecuted gate ${gate}`);
}
for (const command of ['full', 'production', 'tree']) assert.equal(audit[command], 0, `Failed audit command ${command}`);
assert.equal(audit.parseError, undefined, 'Invalid audit evidence');
assert.equal(audit.fullClear, true, 'Full audit requires separate security disposition');
assert.equal(audit.productionClear, true, 'Production audit not clear');
assert.equal(audit.securityDisposition, 'CLEAR', 'Security decision HOLD');
zeroCounts(audit.fullCounts); zeroCounts(audit.productionCounts);
// Cross-check raw audit evidence instead of trusting derived status booleans alone.
for (const name of ['full', 'production']) {
  const report = JSON.parse(readFileSync(`/evidence/${name}.json`, 'utf8'));
  object(report); assert.equal(report.auditReportVersion, 2);
  object(report.vulnerabilities);
  assert.equal(Object.keys(report.vulnerabilities).length, 0, 'Unresolved raw advisory');
  zeroCounts(report.metadata?.vulnerabilities);
}
console.log('All required runtime gates executed successfully; full and production audits clear.');
