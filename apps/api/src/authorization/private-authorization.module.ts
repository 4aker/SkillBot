import { type DynamicModule, Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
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
        PrivateRequestGuard, { provide: APP_GUARD, useExisting: PrivateRequestGuard },
        OwnedResourceRepository, AuthorizedResourceService,
      ],
      exports: [PrivateRequestGuard, AuthorizedResourceService],
    };
  }
}
