import { createHash, randomBytes } from 'node:crypto';

/** Opaque 256-bit bearer; only the canonical 43-character encoding is accepted. */
export function generateGuestToken(): string {
  return randomBytes(32).toString('base64url');
}

export function isGuestToken(value: unknown): value is string {
  if (typeof value !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(value)) return false;
  const bytes = Buffer.from(value, 'base64url');
  return bytes.length === 32 && bytes.toString('base64url') === value;
}

/** Hash decoded random bytes, not permissively decoded/arbitrary text. */
export function guestTokenDigest(value: string): Buffer {
  if (!isGuestToken(value)) throw new Error('Invalid guest credential');
  return createHash('sha256').update(Buffer.from(value, 'base64url')).digest();
}
