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
    // npm Arborist Vuln.toJSON: via mixes dependency names and advisory objects;
    // fixAvailable is boolean or {name, version, isSemVerMajor?}. Count packages,
    // not via advisories (AuditReport.toJSON increments once per package).
    const record = value => value !== null && typeof value === 'object' && !Array.isArray(value);
    const text = value => typeof value === 'string' && value.trim().length > 0;
    const strings = value => Array.isArray(value) && value.every(text);
    const histogram = Object.fromEntries(severities.map(severity => [severity, 0]));
    for (const [packageName, finding] of Object.entries(raw.vulnerabilities)) {
      // Boolean assertions keep raw package/advisory payloads out of error logs.
      assert(text(packageName) && record(finding), 'Invalid audit package record');
      assert(finding.name === packageName, 'Audit package name mismatch');
      assert(severities.includes(finding.severity), 'Unknown audit package severity');
      assert(typeof finding.isDirect === 'boolean', 'Invalid audit direct flag');
      assert(text(finding.range), 'Invalid audit package range');
      assert(strings(finding.effects), 'Invalid audit package effects');
      assert(strings(finding.nodes) && finding.nodes.length > 0, 'Invalid audit package nodes');
      assert(Array.isArray(finding.via) && finding.via.length > 0, 'Missing audit package causes');
      for (const via of finding.via) {
        if (typeof via === 'string') assert(text(via), 'Invalid audit dependency cause');
        else {
          assert(record(via), 'Invalid audit advisory cause');
          assert(Number.isSafeInteger(via.source) && via.source >= 0, 'Invalid audit advisory source');
          assert(text(via.name) && text(via.dependency) && text(via.title) && text(via.url), 'Incomplete audit advisory');
          assert(severities.includes(via.severity) && text(via.range), 'Invalid audit advisory severity/range');
          // Registry CWE/CVSS enrichments may be absent (legacy quick endpoint);
          // they are not required fields of the emitted advisory representation.
        }
      }
      const fix = finding.fixAvailable;
      assert(typeof fix === 'boolean' || (record(fix) && text(fix.name) && text(fix.version) &&
        (!Object.hasOwn(fix, 'isSemVerMajor') || typeof fix.isSemVerMajor === 'boolean')), 'Invalid audit fix availability');
      histogram[finding.severity]++;
    }
    for (const severity of severities) assert(histogram[severity] === counts[severity], 'Audit severity histogram mismatch');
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
