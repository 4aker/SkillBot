import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import * as c from '../dist/index.js';

// C-only manifest/examples. Existing S0-B runtime JSON-schema and examples snapshots
// remain authoritative and byte-unchanged; no generated output claimed in source-only work.
const snapshot = JSON.parse(await readFile(new URL('../snapshots/sessions-v1.json', import.meta.url), 'utf8'));
test('C v1 separate manifest/examples and strict field allowlists', () => {
  assert.equal(snapshot.version, 'C-v1');
  assert.deepEqual(Object.keys(c.sessionContractSchemas), snapshot.schemas);
  for (const [name, schema] of Object.entries(c.sessionContractSchemas)) {
    const example = snapshot.examples[name]; assert.deepEqual(schema.parse(example), example);
    for (const key of ['ownerId', 'token', 'token_digest', 'cookie', 'sessionId']) {
      assert.equal(schema.safeParse({ ...example, [key]: 'forbidden' }).success, false);
    }
  }
  for (const value of [null, [], { token: 'x' }, { expiresAt: 'x' }, { owner: 'x' }]) assert.equal(c.EmptySessionRequestSchema.safeParse(value).success, false);
  for (const csrfToken of ['', 'bad', 'A'.repeat(42), 'A'.repeat(42) + 'B', 'A'.repeat(43) + '=']) {
    assert.equal(c.CurrentSessionResponseSchema.safeParse({ ...snapshot.examples.CurrentSessionResponse, csrfToken }).success, false);
  }
});
test('C errors additive; old error union and golden B snapshots unchanged', async () => {
  const before = JSON.parse(await readFile(new URL('../snapshots/api-v1.json', import.meta.url), 'utf8'));
  assert.deepEqual(c.contractSnapshot(), before);
  for (const code of snapshot.additionalErrorCodes) {
    assert.equal(c.ErrorCodeSchema.safeParse(code).success, false);
    assert.equal(c.SessionErrorCodeSchema.safeParse(code).success, true);
    assert.equal(c.SessionErrorResponseSchema.safeParse({ error: { ...snapshot.examples.SessionErrorResponse.error, code } }).success, true);
  }
  assert.equal(c.SessionErrorResponseSchema.safeParse({ error: { ...snapshot.examples.SessionErrorResponse.error, stack: 'secret' } }).success, false);
  assert.equal(c.HEALTH_ENDPOINT, '/api/v1/health');
});
