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
