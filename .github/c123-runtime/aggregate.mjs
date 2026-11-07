import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { inventories } from './inventories.mjs';

// Deliberately independent of a worker-reported all-values-zero shortcut.
const required = [
  'lint', 'typecheck', 'contracts', 'api-unit', 'web-unit', 'test-source-typecheck',
  'c2-nest-ownership', 'c3-http-parser-cookie', 'c3-vite-proxy', 'c2-real-owner-sql',
  'c3-real-db-http', 'build', 'baseline-db', 'fixture-grants', 'c1-concurrency',
  'least-privilege', 'c1-runtime-lifecycle', 'health-regression',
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
const install = JSON.parse(readFileSync('/evidence/install-status.json', 'utf8'));
assert.deepEqual(install, { install: 0 }, 'Install failed/missing');
for (const file of ['provenance.txt', 'container-images.txt', 'install.txt']) assert(readFileSync(`/evidence/${file}`).length > 0, `Missing evidence ${file}`);
const audit = JSON.parse(readFileSync('/evidence/audit-status.json', 'utf8'));
const verification = JSON.parse(readFileSync('/evidence/verification-status.json', 'utf8'));
object(audit); object(verification);
console.log({ audit, verification });
assert.deepEqual(Object.keys(verification).sort(), [...required].sort(), 'Missing/unknown verification gate');
for (const gate of required) {
  assert.equal(typeof verification[gate], 'number', `Non-numeric gate ${gate}`);
  assert.equal(verification[gate], 0, `Failed/unexecuted gate ${gate}`);
  // Every gate needs a corresponding retained result, not only an optimistic status.
  assert(readFileSync(`/evidence/${gate}.txt`).length > 0, `Missing result evidence ${gate}`);
}
// Independent cross-check of retained sanitized discovery, not just worker booleans.
for (const [name, titles] of Object.entries(inventories)) {
  const report = JSON.parse(readFileSync(`/evidence/${name}-discovery.json`, 'utf8'));
  assert.equal(report.format, name === 'c3-vite-proxy' ? 'node22-testsstream' : 'vitest-v3-json');
  for (const key of ['exit', 'failed', 'skipped', 'pending', 'todo']) assert.equal(report[key], 0, `${name}:${key}`);
  assert.equal(report.total, titles.length); assert.equal(report.passed, titles.length);
  assert.equal(report.tests.length, titles.length);
  assert.deepEqual(report.tests.map(t => t.title).sort(), [...titles].sort(), `Incomplete inventory ${name}`);
  for (const test of report.tests) assert.equal(test.status, 'passed');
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
