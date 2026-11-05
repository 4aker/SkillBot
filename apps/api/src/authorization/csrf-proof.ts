import { createHmac, timingSafeEqual } from 'node:crypto';
import { isGuestToken } from '../guest-sessions/guest-token';

function field(value: string): Buffer {
  const bytes = Buffer.from(value, 'utf8');
  const length = Buffer.alloc(4);
  length.writeUInt32BE(bytes.length);
  return Buffer.concat([length, bytes]);
}

/** Purpose/version, owner, immutable expiry and exact configured browser origin. */
export function csrfProof(token: string, ownerId: string, expiresAt: string, origin: string): string {
  if (!isGuestToken(token)) throw new Error('Invalid guest credential');
  const context = Buffer.concat([field('skillbot-csrf-v1'), field(ownerId), field(expiresAt), field(origin)]);
  return createHmac('sha256', Buffer.from(token, 'base64url')).update(context).digest('base64url');
}

export function verifyCsrf(proof: unknown, expected: string): boolean {
  if (typeof proof !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(proof)) return false;
  const supplied = Buffer.from(proof, 'base64url');
  if (supplied.length !== 32 || supplied.toString('base64url') !== proof) return false;
  const wanted = Buffer.from(expected, 'base64url');
  return wanted.length === 32 && timingSafeEqual(supplied, wanted);
}
