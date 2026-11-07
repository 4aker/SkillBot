// Validate a COMPLETE audit observation, not a security exception or CLEAR policy.
// Used only to permit functional observation with explicit SECURITY_HOLD.
// audit.mjs still runs, retains its raw output/status and exits nonzero on findings.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

export function functionalAuditObservation() {
  const audit = JSON.parse(readFileSync('/evidence/audit-status.json', 'utf8'));
  assert.equal(audit.parseError, undefined, 'Invalid audit capture');
  assert.equal(audit.tree, 0, 'Dependency tree command must complete');
  const observed = {};
  for (const name of ['full', 'production']) {
    assert([0, 1].includes(audit[name]), 'Audit missing, timed out or non-audit exit');
    const raw = JSON.parse(readFileSync(`/evidence/${name}.json`, 'utf8'));
    assert.equal(raw.auditReportVersion, 2);
    assert(raw.vulnerabilities && typeof raw.vulnerabilities === 'object' && !Array.isArray(raw.vulnerabilities));
    assert.equal(raw.error, undefined, 'Audit endpoint/command failure is not findings');
    const counts = raw.metadata?.vulnerabilities;
    assert(counts && typeof counts === 'object');
    const severities = ['info', 'low', 'moderate', 'high', 'critical'];
    assert.deepEqual(Object.keys(counts).sort(), [...severities, 'total'].sort());
    for (const count of Object.values(counts)) assert(Number.isSafeInteger(count) && count >= 0);
    assert.equal(counts.total, severities.reduce((sum, key) => sum + counts[key], 0));
    assert.equal(Object.keys(raw.vulnerabilities).length, counts.total, 'Incomplete raw advisories');
    assert.equal(audit[name], counts.total === 0 ? 0 : 1, 'Raw findings/exit mismatch');
    assert.deepEqual(audit[`${name}Counts`], counts);
    assert.equal(audit[`${name}Clear`], counts.total === 0);
    observed[name] = { exit: audit[name], counts };
  }
  assert.equal(audit.securityDisposition, audit.fullClear && audit.productionClear
    ? 'CLEAR' : 'HOLD_PRODUCT_LEAD_DISPOSITION_REQUIRED', 'Derived security observation mismatch');
  // Functional output never clears security, even if a future feed is clear.
  return { scope: 'AUDIT_OBSERVATION_ONLY', security: 'SECURITY_HOLD', observed,
    reportedSecurityDisposition: audit.securityDisposition };
}
