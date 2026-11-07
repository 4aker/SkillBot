import { type ExecutionContext, HttpException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { inspect } from 'node:util';
import { GuestCookiePolicy } from '../guest-sessions/guest-cookie.policy';
import type { GuestSessionService } from '../guest-sessions/guest-session.service';
import type { GuestSessionOptions } from '../guest-sessions/guest-session.types';
import { requestContext } from './authorization-context';
import { csrfProof } from './csrf-proof';
import { PrivateRequestGuard } from './private-request.guard';

const options: GuestSessionOptions = { profile: 'disposable-test', ttlSeconds: 60,
  cookie: { profile: 'loopback-http', origin: 'http://127.0.0.1:5173', apiBindHost: '127.0.0.1' } };
const token = Buffer.alloc(32, 1).toString('base64url');
const fixtureNow = Date.parse('2030-01-01T00:00:00Z'); // controlled fixture clock, not wall time
const record = { ownerId: '10000000-0000-4000-8000-000000000001',
  expiresAt: new Date(fixtureNow + 60000), checkedAt: new Date(fixtureNow) };
const proof = csrfProof(token, record.ownerId, record.expiresAt.toISOString(), options.cookie.origin);
function setup(method = 'POST', extra?: string[]) {
  const request = { method, rawHeaders: extra ?? ['Host', '127.0.0.1:3000', 'Origin', options.cookie.origin,
    'Cookie', `skillbot_guest_dev=${token}`, 'X-CSRF-Token', proof] };
  const response = { setHeader: vi.fn(), removeHeader: vi.fn() };
  let clock = fixtureNow, revoked = false;
  const resolve = vi.fn(async () => !revoked && clock < record.expiresAt.getTime() ? record : null);
  const guard = new PrivateRequestGuard({ resolve } as unknown as GuestSessionService, new GuestCookiePolicy(options), options);
  const context = { switchToHttp: () => ({ getRequest: () => request, getResponse: () => response }) } as unknown as ExecutionContext;
  return { guard, resolve, request, response, context,
    expire: () => { clock = record.expiresAt.getTime(); }, revoke: () => { revoked = true; } };
}
async function status(action: Promise<unknown>): Promise<number> {
  try { await action; return 200; } catch (error) { return (error as HttpException).getStatus(); }
}
describe('C2 private default-deny request policy', () => {
  it.each(['POST', 'PUT', 'PATCH', 'DELETE'])('allows exact trusted %s only with active session/proof', async method => {
    const s = setup(method);
    expect(await s.guard.canActivate(s.context)).toBe(true);
    const principal = requestContext(s.request);
    expect(Object.keys(principal)).toEqual([]);
    expect(JSON.stringify(principal)).toBe('null');
    expect(inspect(principal)).not.toContain(token);
    expect(s.response.setHeader).toHaveBeenCalledWith('Cache-Control', 'no-store');
  });
  it('allows ordinary GET without Origin, never dispenses a proof without active resolution', async () => {
    const s = setup('GET', ['Host', '127.0.0.1:3000', 'Cookie', `skillbot_guest_dev=${token}`]);
    expect(await s.guard.canActivate(s.context)).toBe(true);
    expect(await s.guard.proofForCurrent(s.request)).toBe(proof);
    s.resolve.mockResolvedValue(null);
    expect(await status(s.guard.proofForCurrent(s.request))).toBe(401);
  });
  it.each(['null', 'http://localhost:5173', 'http://127.0.0.1:5174', 'https://127.0.0.1:5173',
    'http://127.0.0.1:5173/', 'http://127.0.0.1:5173.evil.test', 'http://user@127.0.0.1:5173'])('rejects wrong Origin %s before DB', async origin => {
    const s = setup(); s.request.rawHeaders[3] = origin;
    expect(await status(s.guard.canActivate(s.context))).toBe(403);
    expect(s.resolve).not.toHaveBeenCalled();
    expect(s.response.setHeader).toHaveBeenCalledWith('Cache-Control', 'no-store');
  });
  it('requires Origin despite Referer, rejects duplicates, Fetch Metadata, forwarded and Host spoof', async () => {
    for (const extra of [
      ['Host','127.0.0.1:3000','Referer',options.cookie.origin],
      ['Host','127.0.0.1:3000','Origin',options.cookie.origin,'Origin',options.cookie.origin],
      ['Host','127.0.0.1:3000','Origin',options.cookie.origin,'Sec-Fetch-Site','same-site'],
      ['Host','127.0.0.1:3000','Origin',options.cookie.origin,'X-Forwarded-Proto','https'],
      ['Host','evil.test','Origin',options.cookie.origin],
    ]) {
      const s = setup('POST', extra);
      expect(await status(s.guard.canActivate(s.context))).toBe(403);
      expect(s.resolve).not.toHaveBeenCalled();
    }
  });
  it('missing/malformed/duplicate cookie and inactive session return401, never cookie deletion', async () => {
    for (const cookie of ['', 'skillbot_guest_dev=bad', `skillbot_guest_dev=${token}; skillbot_guest_dev=${token}`]) {
      const s = setup(); s.request.rawHeaders[5] = cookie;
      expect(await status(s.guard.canActivate(s.context))).toBe(401);
      expect(s.resolve).not.toHaveBeenCalled();
      expect(s.response.setHeader.mock.calls.some(([name]) => name.toLowerCase() === 'set-cookie')).toBe(false);
    }
    const s = setup(); s.resolve.mockResolvedValue(null);
    expect(await status(s.guard.canActivate(s.context))).toBe(401);
  });
  it.each(['expire', 'revoke'] as const)('denies %s at resolver boundary with no principal or cookie effect', async state => {
    const s = setup(); s[state]();
    expect(await status(s.guard.canActivate(s.context))).toBe(401);
    expect(() => requestContext(s.request)).toThrow('Authentication required');
    expect(s.response.setHeader.mock.calls.some(([name]) => name.toLowerCase() === 'set-cookie')).toBe(false);
  });
  it('CSRF proof is not an authentication credential, even with a valid-looking cookie encoding', async () => {
    const s = setup(); s.request.rawHeaders[5] = `skillbot_guest_dev=${proof}`;
    s.resolve.mockResolvedValue(null);
    expect(await status(s.guard.canActivate(s.context))).toBe(401);
  });
  it('missing/wrong/other-session/old-cookie/duplicate CSRF return403', async () => {
    for (const value of ['', 'bad', csrfProof(Buffer.alloc(32, 2).toString('base64url'), record.ownerId,
      record.expiresAt.toISOString(), options.cookie.origin)]) {
      const s = setup(); s.request.rawHeaders[7] = value;
      expect(await status(s.guard.canActivate(s.context))).toBe(403);
    }
    const s = setup(); s.request.rawHeaders.push('X-CSRF-Token', proof);
    expect(await status(s.guard.canActivate(s.context))).toBe(403);
  });
  it('HEAD/OPTIONS never admit private body/proof; storage failure sanitized503', async () => {
    for (const method of ['HEAD','OPTIONS','TRACE']) {
      const s = setup(method); expect(await status(s.guard.canActivate(s.context))).toBe(405);
    }
    const s = setup(); s.resolve.mockRejectedValue(new Error('SYNTHETIC_SECRET_SQL'));
    await expect(s.guard.canActivate(s.context)).rejects.toMatchObject({ message: 'Session storage unavailable' });
    expect(await status(s.guard.canActivate(s.context))).toBe(503);
  });
});
