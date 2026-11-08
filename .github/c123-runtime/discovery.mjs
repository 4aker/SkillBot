import assert from 'node:assert/strict';
import { inventories } from './inventories.mjs';

/** Parse first, project only safe inventory fields; raw reports stay /tmp, not artifacts. */
export function discovery(name, format, raw, exit) {
  assert.equal(exit, 0, 'Numeric process exit0 required');
  const expected = inventories[name]; assert(expected, 'Unknown reviewed inventory');
  let tests;
  if (format === 'vitest-v4-json') {
    const report = JSON.parse(raw);
    assert.equal(report.success, true);
    assert.equal(report.numTotalTests, expected.length);
    assert.equal(report.numPassedTests, expected.length);
    assert.equal(report.numPendingTests, 0); assert.equal(report.numFailedTests, 0);
    assert.equal(report.numTodoTests, 0);
    if ('numSkippedTests' in report) assert.equal(report.numSkippedTests, 0);
    tests = report.testResults.flatMap(suite => suite.assertionResults).map(test => ({ title: test.title, status: test.status }));
  } else {
    assert.equal(format, 'node22-testsstream');
    const events = raw.trim().split('\n').map(line => JSON.parse(line));
    assert.equal(events.at(-1)?.type, 'reporter:end', 'Incomplete Node reporter');
    assert.equal(events.filter(e => e.type === 'reporter:end').length, 1);
    const plans = events.filter(e => e.type === 'test:plan');
    assert.equal(plans.length, 1); assert.equal(plans[0].nesting, 0); assert.equal(plans[0].count, expected.length);
    const results = events.filter(e => e.type === 'test:pass' || e.type === 'test:fail');
    assert.equal(results.length, expected.length);
    for (const e of results) {
      assert.equal(e.nesting, 0); assert.equal(e.skip, false); assert.equal(e.todo, false);
      assert.equal(e.type, 'test:pass');
    }
    assert.equal(events.length, results.length + plans.length + 1, 'Unexpected reporter event');
    tests = results.map(e => ({ title: e.name, status: 'passed' }));
  }
  assert.equal(tests.length, expected.length);
  assert.deepEqual(tests.map(t => t.title).sort(), [...expected].sort(), 'Exact title multiset required');
  for (const test of tests) assert.equal(test.status, 'passed');
  return { format, exit, total: tests.length, passed: tests.length, failed: 0, skipped: 0, pending: 0, todo: 0,
    tests: expected.map(title => ({ title, status: 'passed' })) };
}
