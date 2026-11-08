import { type DynamicModule, Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { DbService } from '../db/db.service';
import { GuestCookiePolicy } from '../guest-sessions/guest-cookie.policy';
import { GuestSessionService } from '../guest-sessions/guest-session.service';
import { GuestSessionModule } from '../guest-sessions/guest-session.module';
import { GUEST_SESSION_OPTIONS, type GuestSessionOptions } from '../guest-sessions/guest-session.types';
import { AuthorizedResourceService } from './authorized-resource.service';
import { OwnedResourceRepository } from './owned-resource.repository';
import { PrivateRequestGuard } from './private-request.guard';

/** No routes, no AppModule registration. C3 must explicitly compose guarded surface. */
@Module({})
export class PrivateAuthorizationModule {
  static forDisposableTest(options: GuestSessionOptions): DynamicModule {
    return {
      module: PrivateAuthorizationModule,
      imports: [GuestSessionModule.forDisposableTest(options)],
      providers: [
        { provide: GUEST_SESSION_OPTIONS, useValue: Object.freeze({ ...options, cookie: Object.freeze({ ...options.cookie }) }) },
        {
          provide: PrivateRequestGuard,
          useFactory: (sessions: GuestSessionService, cookies: GuestCookiePolicy, sessionOptions: GuestSessionOptions) =>
            new PrivateRequestGuard(sessions, cookies, sessionOptions),
          inject: [GuestSessionService, GuestCookiePolicy, GUEST_SESSION_OPTIONS],
        },
        { provide: APP_GUARD, useExisting: PrivateRequestGuard },
        OwnedResourceRepository,
        {
          provide: AuthorizedResourceService,
          useFactory: (db: DbService, owners: OwnedResourceRepository) => new AuthorizedResourceService(db, owners),
          inject: [DbService, OwnedResourceRepository],
        },
      ],
      exports: [PrivateRequestGuard, AuthorizedResourceService],
    };
  }
}
