import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { generateGuestToken, guestTokenDigest, isGuestToken } from './guest-token';

describe('guest token primitives (synthetic only)', () => {
  it('uses32 random bytes with canonical unpadded base64url and32-byte SHA256', () => {
    const tokens = Array.from({ length: 64 }, () => generateGuestToken());
    expect(new Set(tokens).size).toBe(64); // smoke regression, not statistical CSPRNG proof
    for (const token of tokens) {
      expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);
      expect(Buffer.from(token, 'base64url')).toHaveLength(32);
      expect(guestTokenDigest(token)).toEqual(
        createHash('sha256').update(Buffer.from(token, 'base64url')).digest(),
      );
      expect(guestTokenDigest(token)).toHaveLength(32);
    }
  });

  it.each([undefined, null, 123, {}, '', 'a'.repeat(42), 'a'.repeat(44),
    'A'.repeat(43) + '=', 'A'.repeat(42) + '/', 'A'.repeat(42) + '+',
    'A'.repeat(42) + 'B', ` ${'A'.repeat(43)}`, `${'A'.repeat(43)}\n`, 'a'.repeat(100000)])(
    'rejects malformed/noncanonical tokens without permissive decoder acceptance %#', (value) => {
      expect(isGuestToken(value)).toBe(false);
    },
  );

  it('never includes rejected input in validation errors', () => {
    const malformed = 'SYNTHETIC_SECRET_NOT_VALID';
    expect(() => guestTokenDigest(malformed)).toThrow('Invalid guest credential');
    try {
      guestTokenDigest(malformed);
    } catch (error) {
      expect(String(error)).not.toContain(malformed);
    }
  });
});
