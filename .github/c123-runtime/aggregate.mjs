import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { inWindow } from './evidence.mjs';
import { inventories } from './inventories.mjs';
import { functionalAuditObservation } from './functional-audit.mjs';
const apiOnly = process.argv.length === 3 && process.argv[2] === '--api-pg';
const functionalOnly = process.argv.length === 3 && process.argv[2] === '--functional';
const apiScope = apiOnly || functionalOnly;
assert(apiScope || process.argv.length === 2, 'Unknown aggregate scope');
if (apiOnly) writeFileSync('/evidence/api-pg-status.json', JSON.stringify({ scope: 'API_PG_ONLY', result: 'NOT_PASS' }) + '\n');
if (functionalOnly) writeFileSync('/evidence/functional-status.json', JSON.stringify({ scope: 'FUNCTIONAL_ONLY', result: 'NOT_PASS', security: 'SECURITY_HOLD' }) + '\n');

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
const scopeRequired = apiScope ? required.filter(name => !['web-unit', 'c3-vite-proxy'].includes(name)) : required;
if (apiScope) {
  assert(inWindow(), 'Original cutoff expired');
  assert.equal(verification['web-unit'], 'NOT_RUN_API_PG_SCOPE');
  assert.equal(verification['c3-vite-proxy'], 'NOT_RUN_C123_QA_02');
}
for (const gate of scopeRequired) {
  assert.equal(typeof verification[gate], 'number', `Non-numeric gate ${gate}`);
  assert.equal(verification[gate], 0, `Failed/unexecuted gate ${gate}`);
  // Every gate needs a corresponding retained result, not only an optimistic status.
  assert(readFileSync(`/evidence/${gate}.txt`).length > 0, `Missing result evidence ${gate}`);
}
// Independent cross-check of retained sanitized discovery, not just worker booleans.
for (const [name, titles] of Object.entries(inventories)) {
  if (apiScope && name === 'c3-vite-proxy') continue;
  const report = JSON.parse(readFileSync(`/evidence/${name}-discovery.json`, 'utf8'));
  assert.equal(report.format, name === 'c3-vite-proxy' ? 'node22-testsstream' : 'vitest-v3-json');
  for (const key of ['exit', 'failed', 'skipped', 'pending', 'todo']) assert.equal(report[key], 0, `${name}:${key}`);
  assert.equal(report.total, titles.length); assert.equal(report.passed, titles.length);
  assert.equal(report.tests.length, titles.length);
  assert.deepEqual(report.tests.map(t => t.title).sort(), [...titles].sort(), `Incomplete inventory ${name}`);
  for (const test of report.tests) assert.equal(test.status, 'passed');
}
let functionalAudit;
if (functionalOnly) functionalAudit = functionalAuditObservation();
else {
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
} // API_PG and default full aggregate retain every original strict audit assertion.
if (apiScope) {
  const phases = JSON.parse(readFileSync('/evidence/phase-status.json', 'utf8'));
  assert.deepEqual(phases, { completed: ['c3-real-db-http', 'c2-real-owner-sql', 'c1-concurrency',
    'least-privilege', 'c1-runtime-lifecycle', 'd1-fixture-acl', 'd1-real-db-http'] }, 'Missing/reordered phases');
  const d1 = JSON.parse(readFileSync('/evidence/d1-status.json', 'utf8'));
  assert.deepEqual(d1, { 'd1-fixture-acl': 0, 'd1-real-db-http': 0 }, 'D1 missing/failed/unexecuted');
  for (const name of Object.keys(d1)) assert(readFileSync(`/evidence/${name}.txt`).length > 0);
  const acl = JSON.parse(readFileSync('/evidence/d1-acl-identity.json', 'utf8'));
  assert.equal(acl.scope, 'DISPOSABLE_D1_ONLY');
  for (const key of ['expected42501', 'defaultAclEmpty', 'publicTableAclEmpty', 'forUpdateGuestAndJourney', 'existingC2TargetValidated']) assert.equal(acl[key], true);
  assert.equal(acl.d1FixtureCollision, false);
  assert.equal(acl.originalDenials, 3); assert.equal(acl.expandedDenials, 21);
  assert.equal(acl.before.effectiveAclExact, true); assert.equal(acl.after.effectiveAclExact, true);
  assert.equal(acl.before.tablesChecked, 10); assert.equal(acl.after.tablesChecked, 10);
  assert(acl.before.columnsChecked > 0 && acl.before.columnsChecked === acl.after.columnsChecked);
  assert.deepEqual(acl.identities, [
    { role: 's0_migrator', pg17: true, nonPrivileged: true, memberships: 0 },
    { role: 's0_guest_app', pg17: true, nonPrivileged: true, memberships: 0 },
  ]);
  assert.equal(acl.seedAuthority, 'MIGRATOR_ONLY_NO_RUNTIME_CATALOGUE_WRITES');
  assert.deepEqual(acl.lifecycle, { rotated: true, revoked: true, expired: true,
    staleCreateSelect401: 6, noExtraJourneyOrSelection: true });
  assert.deepEqual(acl.interleaving, { pgBlockObserved: true, d1CommitThenRevoke: true, staleD1Write401: true, journeyCount: 1 });
  assert(inWindow(), 'Original cutoff expired');
  if (functionalOnly) {
    writeFileSync('/evidence/functional-status.json', JSON.stringify({ scope: 'FUNCTIONAL_ONLY', result: 'FUNCTIONAL_EVIDENCE_PASS',
      security: 'SECURITY_HOLD', audit: functionalAudit, apiPg: 'NOT_PASS_NOT_EVALUATED_BY_THIS_SCOPE', fullCi: 'NOT_PASS',
      proxy: 'NOT_RUN_C123_QA_02', browser: 'NOT_RUN', required: scopeRequired,
      scopedTests: { c3: 7, c2: 7, c1: 7, d1: 8 }, d1 }, null, 2) + '\n');
    console.log('FUNCTIONAL_EVIDENCE_PASS / SECURITY_HOLD; not API_PG_PASS or full CI.');
  } else {
  writeFileSync('/evidence/api-pg-status.json', JSON.stringify({ scope: 'API_PG_ONLY', result: 'API_PG_PASS',
    fullCi: 'NOT_PASS', proxy: 'NOT_RUN_C123_QA_02', browser: 'NOT_RUN', required: scopeRequired,
    scopedTests: { c3: 7, c2: 7, c1: 7, d1: 8 }, d1, securityDisposition: 'CLEAR' }, null, 2) + '\n');
  console.log('API_PG_PASS only; proxy/browser NOT_RUN; full CI NOT_PASS.');
  }
} else console.log('All required runtime gates executed successfully; full and production audits clear.');
