import { type DynamicModule, Module } from '@nestjs/common';
import { DbService } from '../db/db.service';
import { GuestCookiePolicy } from './guest-cookie.policy';
import { GuestSessionRepository } from './guest-session.repository';
import { GuestSessionService } from './guest-session.service';
import {
  GUEST_SESSION_OPTIONS,
  type GuestSessionOptions,
  validateSessionOptions,
} from './guest-session.types';

/** Separate C1-owned pool; does not tighten the existing health provider's3000ms timeout. */
class GuestSessionDbService extends DbService {
  protected override readonly connectionTimeoutMillis = 1000;
}

/** Deliberately NOT imported by AppModule. No controllers or public auth surface in C1. */
@Module({})
export class GuestSessionModule {
  static forDisposableTest(options: GuestSessionOptions): DynamicModule {
    validateSessionOptions(options);
    const configured = Object.freeze({ ...options, cookie: Object.freeze({ ...options.cookie }) });
    return {
      module: GuestSessionModule,
      providers: [
        { provide: GUEST_SESSION_OPTIONS, useValue: configured },
        {
          provide: DbService,
          useFactory: () => {
            // Fail closed before even constructing the lazy pool. These checks are
            // targeting guards, NOT permission/isolation proof or permission to spoof CI.
            if (process.env.GITHUB_ACTIONS !== 'true' || process.env.PGHOST !== '127.0.0.1' ||
                process.env.PGPORT !== '5432' || process.env.PGDATABASE !== 'skillbot_s0_ci' ||
                process.env.PGUSER !== 's0_guest_app' ||
                process.env.PGPASSWORD !== 's0_guest_app_fixture_only') {
              throw new Error('Guest session module requires approved disposable CI runtime identity');
            }
            return new GuestSessionDbService();
          },
        },
        GuestCookiePolicy,
        {
          provide: GuestSessionRepository,
          useFactory: (db: DbService) => new GuestSessionRepository(db),
          inject: [DbService],
        },
        {
          provide: GuestSessionService,
          useFactory: (repository: GuestSessionRepository, cookies: GuestCookiePolicy, sessionOptions: GuestSessionOptions) =>
            new GuestSessionService(repository, cookies, sessionOptions),
          inject: [GuestSessionRepository, GuestCookiePolicy, GUEST_SESSION_OPTIONS],
        },
      ],
      exports: [GuestSessionService, GuestCookiePolicy, DbService],
    };
  }
}
