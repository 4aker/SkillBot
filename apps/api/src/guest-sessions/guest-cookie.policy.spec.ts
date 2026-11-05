import { describe, expect, it } from 'vitest';
import { GuestCookiePolicy } from './guest-cookie.policy';
import { validateSessionOptions, type GuestSessionOptions } from './guest-session.types';

const token = Buffer.alloc(32, 7).toString('base64url');
const options: GuestSessionOptions = {
  profile: 'disposable-test', ttlSeconds: 60,
  cookie: { profile: 'loopback-http', origin: 'http://127.0.0.1:5173', apiBindHost: '127.0.0.1' },
};
const now = new Date('2026-11-05T00:00:00Z');
const expiry = new Date(now.getTime() + 60999);

describe('explicit guest cookie profiles', () => {
  it('allows insecure cookie ONLY for exact explicit canonical loopback HTTP profile', () => {
    const policy = new GuestCookiePolicy(options);
    const cookie = policy.issueAfterCommit(token, expiry, now);
    expect(cookie).toBe(`skillbot_guest_dev=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=60; Expires=${expiry.toUTCString()}`);
    expect(cookie).not.toContain('Domain=');
    expect(cookie).not.toContain('Secure');
  });

  it('always uses Secure __Host cookie for HTTPS; deletion matches name/path/flags', () => {
    const policy = new GuestCookiePolicy({
      ...options, cookie: { ...options.cookie, profile: 'https', origin: 'https://skillbot.test' },
    });
    expect(policy.issueAfterCommit(token, expiry, now)).toContain('__Host-skillbot_guest=');
    expect(policy.issueAfterCommit(token, expiry, now)).toContain('Path=/; HttpOnly; Secure; SameSite=Lax');
    expect(policy.clearAfterCommittedRevoke()).toBe('__Host-skillbot_guest=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT');
  });

  it.each(['http://localhost:5173', 'http://127.0.0.1:3000', 'http://192.0.2.1:5173',
    'https://127.0.0.1:5173', 'http://127.0.0.1:5173/', 'http://user@127.0.0.1:5173'])('rejects alternate/malformed dev origin %s', (origin) => {
    expect(() => new GuestCookiePolicy({ ...options, cookie: { ...options.cookie, origin } })).toThrow();
  });

  it('rejects HTTP in HTTPS profile and nonloopback API binding', () => {
    expect(() => new GuestCookiePolicy({ ...options, cookie: { ...options.cookie, profile: 'https' } })).toThrow();
    expect(() => new GuestCookiePolicy({ ...options, cookie: { ...options.cookie, apiBindHost: '0.0.0.0' } } as unknown as GuestSessionOptions)).toThrow();
  });

  it.each([undefined, 0, 59, 3601, 60.5, NaN, Infinity])('rejects invalid/missing TTL %#', (ttlSeconds) => {
    expect(() => validateSessionOptions({ ...options, ttlSeconds } as GuestSessionOptions)).toThrow();
  });

  it('does not issue expired, subsecond or nonfinite expiry; rounds down remaining Max-Age', () => {
    const policy = new GuestCookiePolicy(options);
    for (const expires of [new Date(now), new Date(now.getTime() + 999), new Date(NaN)]) {
      expect(() => policy.issueAfterCommit(token, expires, now)).toThrow();
    }
    expect(policy.issueAfterCommit(token, new Date(now.getTime() + 120001), now)).toContain('Max-Age=120;');
  });

  it('selects ONLY selected profile, rejects duplicates/ambiguous raw headers and encodings', () => {
    const policy = new GuestCookiePolicy(options);
    expect(policy.read([`other=x; skillbot_guest_dev=${token}`])).toBe(token);
    for (const headers of [[], [''], [`__Host-skillbot_guest=${token}`],
      [`skillbot_guest_dev=${token}`, `skillbot_guest_dev=${token}`],
      [`skillbot_guest_dev=${token}; skillbot_guest_dev=${token}`],
      [`skillbot_guest_dev="${token}"`], [`skillbot_guest_dev=${token}=`],
      [`skillbot_guest_dev=%41${token.slice(1)}`], ['x'.repeat(16385)]]) {
      expect(policy.read(headers)).toBeNull();
    }
  });
});
