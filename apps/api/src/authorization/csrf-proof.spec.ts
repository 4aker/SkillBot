import { describe, expect, it } from 'vitest';
import { csrfProof, verifyCsrf } from './csrf-proof';

const a = Buffer.alloc(32, 1).toString('base64url');
const b = Buffer.alloc(32, 2).toString('base64url');
const owner = '10000000-0000-4000-8000-000000000001';
const expiry = '2026-11-06T00:00:00.000Z';
const origin = 'http://127.0.0.1:5173';
describe('C2 stateless session-bound CSRF', () => {
  it('is stable,32 bytes, distinct from cookie, validates only exact context', () => {
    const proof = csrfProof(a, owner, expiry, origin);
    expect(proof).not.toBe(a);
    expect(Buffer.from(proof, 'base64url')).toHaveLength(32);
    expect(csrfProof(a, owner, expiry, origin)).toBe(proof);
    expect(verifyCsrf(proof, proof)).toBe(true);
    for (const changed of [csrfProof(b, owner, expiry, origin), csrfProof(a, owner + 'x', expiry, origin),
      csrfProof(a, owner, expiry + 'x', origin), csrfProof(a, owner, expiry, 'http://localhost:5173')]) {
      expect(verifyCsrf(changed, proof)).toBe(false);
    }
  });
  it.each([undefined, '', 'x', 'a'.repeat(44), 'A'.repeat(42) + 'B', 'a'.repeat(43) + '=',
    'A'.repeat(42) + '/', 'a'.repeat(100000)])('fails closed for malformed proof %#', proof => {
    expect(verifyCsrf(proof, csrfProof(a, owner, expiry, origin))).toBe(false);
  });
  it('length-prefixes fields rather than ambiguous concatenation', () => {
    expect(csrfProof(a, 'ab', 'c', origin)).not.toBe(csrfProof(a, 'a', 'bc', origin));
  });
});
