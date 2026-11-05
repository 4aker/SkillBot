import { Inject, Injectable } from '@nestjs/common';
import { isGuestToken } from './guest-token';
import { GUEST_SESSION_OPTIONS, type GuestSessionOptions } from './guest-session.types';

@Injectable()
export class GuestCookiePolicy {
  readonly name: '__Host-skillbot_guest' | 'skillbot_guest_dev';
  private readonly attributes: string;

  constructor(@Inject(GUEST_SESSION_OPTIONS) options: GuestSessionOptions) {
    const { cookie } = options;
    let origin: URL;
    try {
      origin = new URL(cookie.origin);
    } catch {
      throw new Error('Invalid configured guest cookie origin');
    }
    if (origin.origin !== cookie.origin || cookie.apiBindHost !== '127.0.0.1') {
      throw new Error('Guest cookie requires an exact origin and loopback API binding');
    }
    if (cookie.profile === 'loopback-http' && cookie.origin === 'http://127.0.0.1:5173') {
      this.name = 'skillbot_guest_dev';
      this.attributes = 'Path=/; HttpOnly; SameSite=Lax';
    } else if (cookie.profile === 'https' && origin.protocol === 'https:') {
      this.name = '__Host-skillbot_guest';
      this.attributes = 'Path=/; HttpOnly; Secure; SameSite=Lax';
    } else {
      throw new Error('Guest cookie profile does not match configured origin');
    }
  }

  /** After committed create/rotate only. No generic invalid-cookie clearing API. */
  issueAfterCommit(token: string, expiresAt: Date, checkedAt: Date): string {
    if (!isGuestToken(token)) throw new Error('Invalid guest credential');
    const remaining = Math.floor((expiresAt.getTime() - checkedAt.getTime()) / 1000);
    if (!Number.isFinite(remaining) || remaining < 1 || remaining > 3600) {
      throw new Error('Guest cookie has no valid remaining test lifetime');
    }
    return `${this.name}=${token}; ${this.attributes}; Max-Age=${remaining}; Expires=${expiresAt.toUTCString()}`;
  }

  /** Caller may use ONLY after committed authenticated revoke; never on401/no-cookie. */
  clearAfterCommittedRevoke(): string {
    return `${this.name}=; ${this.attributes}; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT`;
  }

  /** Raw Cookie header occurrences, not an already merged/decoded header map. */
  read(rawCookieHeaders: readonly string[]): string | null {
    if (rawCookieHeaders.length !== 1) return null;
    const header = rawCookieHeaders[0];
    if (!header || Buffer.byteLength(header, 'utf8') > 16 * 1024) return null;
    if ([...header].some((character) => character.charCodeAt(0) < 32 || character.charCodeAt(0) === 127)) return null;
    let selected: string | undefined;
    for (const pair of header.split(';')) {
      const separator = pair.indexOf('=');
      const key = (separator < 0 ? pair : pair.slice(0, separator)).trim();
      if (key !== this.name) continue;
      if (selected !== undefined || separator < 0) return null;
      selected = pair.slice(separator + 1).trim();
    }
    return isGuestToken(selected) ? selected : null;
  }
}
