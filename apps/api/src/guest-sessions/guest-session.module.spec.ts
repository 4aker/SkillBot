import { describe, expect, it, vi } from 'vitest';
import { GuestSessionModule } from './guest-session.module';
import { DbService } from '../db/db.service';
import type { GuestSessionOptions } from './guest-session.types';

const options: GuestSessionOptions = {
  profile: 'disposable-test', ttlSeconds: 60,
  cookie: { profile: 'loopback-http', origin: 'http://127.0.0.1:5173', apiBindHost: '127.0.0.1' },
};

describe('C1 module is explicit, controller-free and fail-closed', () => {
  it('has no controller and requires explicit test TTL; no production default', () => {
    const module = GuestSessionModule.forDisposableTest(options);
    expect(module.controllers).toBeUndefined();
    expect(() => GuestSessionModule.forDisposableTest({ ...options, ttlSeconds: 0 })).toThrow();
  });

  it('preserves shared health3000ms default and scopes1000ms acquisition to C1-owned pool', () => {
    vi.stubEnv('GITHUB_ACTIONS', 'true');
    vi.stubEnv('PGHOST', '127.0.0.1');
    vi.stubEnv('PGPORT', '5432');
    vi.stubEnv('PGDATABASE', 'skillbot_s0_ci');
    vi.stubEnv('PGUSER', 's0_guest_app');
    vi.stubEnv('PGPASSWORD', 's0_guest_app_fixture_only');
    try {
      const module = GuestSessionModule.forDisposableTest(options);
      const provider = module.providers!.find((item) =>
        typeof item === 'object' && 'provide' in item && item.provide === DbService);
      if (!provider || typeof provider !== 'object' || !('useFactory' in provider)) {
        throw new Error('Expected guarded database provider');
      }
      const c1 = provider.useFactory!() as DbService;
      const health = new DbService();
      expect(Object.getOwnPropertyDescriptor(health, 'connectionTimeoutMillis')!.value).toBe(3000);
      expect(Object.getOwnPropertyDescriptor(c1, 'connectionTimeoutMillis')!.value).toBe(1000);
      // Constructors are lazy. No acquire/ping, Pool or real database access in this test.
      expect(c1).not.toBe(health);
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it('refuses local/persistent target before constructing database provider', () => {
    vi.stubEnv('GITHUB_ACTIONS', '');
    vi.stubEnv('PGHOST', '127.0.0.1');
    vi.stubEnv('PGDATABASE', 'skillbot_s0_dev');
    vi.stubEnv('PGUSER', 'skillbot_s0_app');
    try {
      const module = GuestSessionModule.forDisposableTest(options);
      const provider = module.providers!.find((item) =>
        typeof item === 'object' && 'provide' in item && item.provide === DbService);
      if (!provider || typeof provider !== 'object' || !('useFactory' in provider)) {
        throw new Error('Expected guarded database provider');
      }
      expect(() => provider.useFactory!()).toThrow('Guest session module requires approved disposable CI runtime identity');
    } finally {
      vi.unstubAllEnvs();
    }
  });
});
