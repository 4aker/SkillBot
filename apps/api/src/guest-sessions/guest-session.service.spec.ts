import { inspect } from 'node:util';
import { describe, expect, it, vi } from 'vitest';
import { GuestCookiePolicy } from './guest-cookie.policy';
import { GuestSessionRepository } from './guest-session.repository';
import { GuestSessionService } from './guest-session.service';
import { guestTokenDigest } from './guest-token';
import {
  GuestSessionCollisionError,
  GuestSessionUnavailableError,
  type GuestSessionOptions,
  type GuestSessionRecord,
} from './guest-session.types';

const options: GuestSessionOptions = {
  profile: 'disposable-test', ttlSeconds: 60,
  cookie: { profile: 'loopback-http', origin: 'http://127.0.0.1:5173', apiBindHost: '127.0.0.1' },
};
const tokenA = Buffer.alloc(32, 1).toString('base64url');
const tokenB = Buffer.alloc(32, 2).toString('base64url');
const checkedAt = new Date('2026-11-05T00:00:00Z');
const session: GuestSessionRecord = {
  ownerId: '00000000-0000-4000-8000-000000000001',
  expiresAt: new Date(checkedAt.getTime() + 60000), checkedAt,
};

function setup() {
  const repo = {
    create: vi.fn(async (_id: string, _digest: Buffer, _ttl: number): Promise<GuestSessionRecord> => session),
    resolve: vi.fn(async (_digest: Buffer): Promise<GuestSessionRecord | null> => session),
    rotate: vi.fn(async (_old: Buffer, _next: Buffer): Promise<GuestSessionRecord | null> => session),
    revoke: vi.fn(async (_digest: Buffer): Promise<GuestSessionRecord | null> => session),
  };
  const policy = new GuestCookiePolicy(options);
  const service = new GuestSessionService(repo as unknown as GuestSessionRepository, policy, options);
  return { repo, service, policy };
}

describe('C1 session service — no HTTP guards/routes', () => {
  it('creates server UUID/digest-only repository input; keeps raw bearer only in private cookie receipt', async () => {
    const { repo, service } = setup();
    const result = await service.create();
    const cookie = result.cookieHeader();
    const token = cookie.split(';')[0]!.split('=')[1]!;
    const [id, digest, ttl] = repo.create.mock.calls[0]!;
    expect(id).toMatch(/^[0-9a-f-]{36}$/);
    expect(digest).toEqual(guestTokenDigest(token));
    expect(ttl).toBe(60);
    expect(JSON.stringify(repo.create.mock.calls)).not.toContain(token);
    expect(JSON.stringify(result)).toBe(JSON.stringify({ active: true, expiresAt: session.expiresAt.toISOString() }));
    expect(JSON.stringify(result)).not.toContain(session.ownerId);
    expect(inspect(result)).not.toContain(token);
    expect(inspect(result)).not.toContain('skillbot_guest_dev=');
  });

  it('invalid/missing tokens do not access storage or produce any cookie operation', async () => {
    const { repo, service } = setup();
    for (const token of [undefined, null, '', 'malformed', `${tokenA}=`, 'x'.repeat(100000)]) {
      expect(await service.resolve(token)).toBeNull();
      expect(await service.rotate(token)).toBeNull();
      expect(await service.revoke(token)).toBeNull();
    }
    for (const method of Object.values(repo)) expect(method).not.toHaveBeenCalled();
  });

  it('resolves only by digest; unknown/expired/revoked storage misses never auto-create', async () => {
    const { repo, service } = setup();
    expect(await service.resolve(tokenA)).toEqual(session);
    expect(repo.resolve).toHaveBeenCalledWith(guestTokenDigest(tokenA));
    repo.resolve.mockResolvedValue(null);
    expect(await service.resolve(tokenA)).toBeNull();
    expect(repo.create).not.toHaveBeenCalled();
  });

  it('rotation keeps owner and expiry, changes only token digest, and creates cookie after resolution', async () => {
    const { repo, service } = setup();
    const result = await service.rotate(tokenA);
    const replacement = result!.cookieHeader().split(';')[0]!.split('=')[1]!;
    expect(replacement).not.toBe(tokenA);
    expect(repo.rotate).toHaveBeenCalledWith(guestTokenDigest(tokenA), guestTokenDigest(replacement));
    expect(result!.session.ownerId).toBe(session.ownerId);
    expect(result!.session.expiresAt).toEqual(session.expiresAt);
    expect(repo.create).not.toHaveBeenCalled();
  });

  it('stale rotation/revoke loses with no cookie, no UUID fallback or false successful logout', async () => {
    const { repo, service, policy } = setup();
    const issue = vi.spyOn(policy, 'issueAfterCommit');
    const clear = vi.spyOn(policy, 'clearAfterCommittedRevoke');
    repo.rotate.mockResolvedValue(null);
    repo.revoke.mockResolvedValue(null);
    expect(await service.rotate(tokenA)).toBeNull();
    expect(await service.revoke(tokenA)).toBeNull();
    expect(issue).not.toHaveBeenCalled();
    expect(clear).not.toHaveBeenCalled();
    expect(repo.revoke).toHaveBeenCalledWith(guestTokenDigest(tokenA));
    expect(repo.resolve).not.toHaveBeenCalled();
  });

  it('returns cookie deletion ONLY after authenticated successful revoke', async () => {
    const { repo, service, policy } = setup();
    let commit: (value: GuestSessionRecord) => void = () => undefined;
    repo.revoke.mockReturnValue(new Promise<GuestSessionRecord>((resolve) => { commit = resolve; }));
    const clear = vi.spyOn(policy, 'clearAfterCommittedRevoke');
    const pending = service.revoke(tokenA);
    expect(clear).not.toHaveBeenCalled();
    commit(session);
    const receipt = await pending;
    expect(clear).toHaveBeenCalledOnce();
    expect(receipt!.cookieHeader()).toContain('Max-Age=0');
    expect(JSON.stringify(receipt)).toBe('null');
  });

  it('caps random collision retries at3 and never issues on storage failure', async () => {
    const { repo, service, policy } = setup();
    const issue = vi.spyOn(policy, 'issueAfterCommit');
    repo.create.mockRejectedValue(new GuestSessionCollisionError());
    await expect(service.create()).rejects.toBeInstanceOf(GuestSessionUnavailableError);
    expect(repo.create).toHaveBeenCalledTimes(3);
    repo.rotate.mockRejectedValue(new GuestSessionCollisionError());
    await expect(service.rotate(tokenA)).rejects.toBeInstanceOf(GuestSessionUnavailableError);
    expect(repo.rotate).toHaveBeenCalledTimes(3);
    repo.revoke.mockRejectedValue(new GuestSessionUnavailableError());
    await expect(service.revoke(tokenB)).rejects.toBeInstanceOf(GuestSessionUnavailableError);
    expect(issue).not.toHaveBeenCalled();
  });

  it('delayed stale read does not erase a subsequent successful rotation cookie', async () => {
    const { repo, service, policy } = setup();
    let finish: (value: null) => void = () => undefined;
    repo.resolve.mockReturnValue(new Promise<null>((resolve) => { finish = resolve; }));
    const clear = vi.spyOn(policy, 'clearAfterCommittedRevoke');
    const oldRead = service.resolve(tokenA);
    const rotated = await service.rotate(tokenA);
    finish(null);
    expect(await oldRead).toBeNull();
    expect(rotated!.cookieHeader()).toContain('skillbot_guest_dev=');
    expect(clear).not.toHaveBeenCalled();
  });
});
