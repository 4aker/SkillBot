export const GUEST_SESSION_OPTIONS = Symbol('GUEST_SESSION_OPTIONS');

export interface GuestSessionOptions {
  /** Required disposable-test lifetime, not a production retention default. */
  ttlSeconds: number;
  profile: 'disposable-test';
  cookie: {
    profile: 'loopback-http' | 'https';
    /** Exact serialized browser origin; never derived from request headers. */
    origin: string;
    apiBindHost: '127.0.0.1';
  };
}

export function validateSessionOptions(options: GuestSessionOptions): void {
  if (
    options.profile !== 'disposable-test' ||
    !Number.isInteger(options.ttlSeconds) ||
    options.ttlSeconds < 60 ||
    options.ttlSeconds > 3600
  ) {
    throw new Error('Explicit disposable session TTL must be 60–3600 seconds');
  }
}

/** Internal authenticated identity only; never an HTTP response DTO. */
export interface GuestSessionRecord {
  ownerId: string;
  expiresAt: Date;
  checkedAt: Date;
}

export class GuestSessionUnavailableError extends Error {
  constructor() {
    // Deliberately do not attach the driver error, SQL, parameters or cause.
    super('Guest session storage unavailable');
    this.name = 'GuestSessionUnavailableError';
  }
}

export class GuestSessionLimitedError extends Error {
  constructor(readonly retryAfterSeconds: number) {
    super('Disposable guest session capacity unavailable');
    this.name = 'GuestSessionLimitedError';
  }
}

/** Internal retry signal only; never expose a PostgreSQL unique-key detail. */
export class GuestSessionCollisionError extends Error {
  constructor() {
    super('Guest session credential collision');
    this.name = 'GuestSessionCollisionError';
  }
}
