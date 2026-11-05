import { Inject, Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { GuestCookiePolicy } from './guest-cookie.policy';
import { GuestSessionRepository } from './guest-session.repository';
import { generateGuestToken, guestTokenDigest, isGuestToken } from './guest-token';
import {
  GUEST_SESSION_OPTIONS,
  GuestSessionCollisionError,
  GuestSessionUnavailableError,
  validateSessionOptions,
  type GuestSessionOptions,
  type GuestSessionRecord,
} from './guest-session.types';

export interface PublicGuestSession {
  readonly active: true;
  readonly expiresAt: string;
}

/** Retains ONLY public allowlisted data plus a private trusted-transport cookie. */
export class CommittedGuestSession {
  readonly #cookie: string;
  readonly #publicSession: Readonly<PublicGuestSession>;

  constructor(session: GuestSessionRecord, cookie: string) {
    // Do not retain the internal record, ownerId, checkedAt or any extra runtime fields.
    this.#publicSession = Object.freeze({ active: true, expiresAt: session.expiresAt.toISOString() });
    this.#cookie = cookie;
    Object.freeze(this);
  }

  /** Future C3 transport must write ONLY to Set-Cookie, after all C2/C3 guards. */
  cookieHeader(): string {
    return this.#cookie;
  }

  publicDto(): PublicGuestSession {
    return { active: this.#publicSession.active, expiresAt: this.#publicSession.expiresAt };
  }

  toJSON(): PublicGuestSession {
    return this.publicDto();
  }
}

/** Internal successful-logout receipt; no public session payload or bearer. */
export class CommittedGuestRevocation {
  readonly #cookie: string;

  constructor(cookie: string) {
    this.#cookie = cookie;
  }

  cookieHeader(): string {
    return this.#cookie;
  }

  toJSON(): null {
    return null;
  }
}

@Injectable()
export class GuestSessionService {
  constructor(
    private readonly repository: GuestSessionRepository,
    private readonly cookies: GuestCookiePolicy,
    @Inject(GUEST_SESSION_OPTIONS) private readonly options: GuestSessionOptions,
  ) {
    validateSessionOptions(options);
  }

  /** Internal bootstrap primitive, not exposed until C2/C3 request guards exist. */
  async create(): Promise<CommittedGuestSession> {
    const started = performance.now();
    for (let attempt = 0; attempt < 3; attempt++) {
      const token = generateGuestToken();
      try {
        const session = await this.repository.create(
          randomUUID(), guestTokenDigest(token), this.options.ttlSeconds,
        );
        return this.issued(session, token, started);
      } catch (error) {
        if (error instanceof GuestSessionCollisionError && attempt < 2) continue;
        if (error instanceof GuestSessionCollisionError) throw new GuestSessionUnavailableError();
        throw error;
      }
    }
    throw new GuestSessionUnavailableError();
  }

  /** Missing/malformed/unknown/expired/revoked are indistinguishable; never a cookie effect. */
  async resolve(token: unknown): Promise<GuestSessionRecord | null> {
    if (!isGuestToken(token)) return null;
    return this.repository.resolve(guestTokenDigest(token));
  }

  async rotate(token: unknown): Promise<CommittedGuestSession | null> {
    if (!isGuestToken(token)) return null;
    const started = performance.now();
    const oldDigest = guestTokenDigest(token);
    for (let attempt = 0; attempt < 3; attempt++) {
      const replacement = generateGuestToken();
      // Do not generate a "rotation" that reuses the old bearer (even on random collision).
      if (replacement === token) continue;
      try {
        const session = await this.repository.rotate(oldDigest, guestTokenDigest(replacement));
        return session ? this.issued(session, replacement, started) : null;
      } catch (error) {
        if (error instanceof GuestSessionCollisionError && attempt < 2) continue;
        if (error instanceof GuestSessionCollisionError) throw new GuestSessionUnavailableError();
        throw error;
      }
    }
    throw new GuestSessionUnavailableError();
  }

  /** Null (including missing token) produces NO deletion header; no UUID fallback. */
  async revoke(token: unknown): Promise<CommittedGuestRevocation | null> {
    if (!isGuestToken(token)) return null;
    const session = await this.repository.revoke(guestTokenDigest(token));
    return session
      ? new CommittedGuestRevocation(this.cookies.clearAfterCommittedRevoke())
      : null;
  }

  private issued(session: GuestSessionRecord, token: string, started: number): CommittedGuestSession {
    // Conservative monotonic elapsed bound includes pool, lock, commit and retry delays.
    // Server expiry remains authoritative; no local wall-clock/NTP trust or TTL extension.
    const checkedAt = new Date(session.checkedAt.getTime() + Math.ceil(performance.now() - started));
    try {
      return new CommittedGuestSession(
        session, this.cookies.issueAfterCommit(token, session.expiresAt, checkedAt),
      );
    } catch {
      // Commit may already have happened. Never replay old/new token or claim continuity.
      throw new GuestSessionUnavailableError();
    }
  }
}
