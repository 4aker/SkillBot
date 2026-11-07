import { type DynamicModule, Module } from '@nestjs/common';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { PrivateRequestGuard } from '../authorization/private-request.guard';
import { GuestSessionModule } from '../guest-sessions/guest-session.module';
import { GuestSessionService } from '../guest-sessions/guest-session.service';
import { GuestCookiePolicy } from '../guest-sessions/guest-cookie.policy';
import { GUEST_SESSION_OPTIONS, type GuestSessionOptions } from '../guest-sessions/guest-session.types';
import { SessionController } from './session.controller';
import { SessionErrorsFilter } from './session-errors.filter';
import { SessionTransportGuard } from './session-transport.guard';

/** Disconnected, session-only root composition for separately authorized disposable QA.
 * REQUIRE NestFactory.create(...,{bodyParser:false}), no CORS/cache/earlier body parser.
 * Not imported by AppModule, not launched by main. Never compose with private domain
 * controllers: this guard's only anonymous cases are exact bootstrap/no-cookie logout.
 * Private applications keep the unchanged C2 PrivateAuthorizationModule APP_GUARD.
 */
@Module({})
export class SessionTransportModule {
  static forDisposableTest(options: GuestSessionOptions): DynamicModule {
    return {
      module: SessionTransportModule,
      imports: [GuestSessionModule.forDisposableTest(options)],
      controllers: [SessionController],
      providers: [
        { provide: GUEST_SESSION_OPTIONS, useValue: Object.freeze({ ...options, cookie: Object.freeze({ ...options.cookie }) }) },
        // Explicit factory: imported class param metadata is not reliably retained by
        // every test transpiler; exercise this same provider graph in HTTP specs.
        { provide: PrivateRequestGuard, useFactory: (sessions: GuestSessionService, cookies: GuestCookiePolicy) =>
          new PrivateRequestGuard(sessions, cookies, options), inject: [GuestSessionService, GuestCookiePolicy] },
        SessionTransportGuard,
        { provide: APP_GUARD, useExisting: SessionTransportGuard },
        { provide: APP_FILTER, useClass: SessionErrorsFilter },
      ],
    };
  }
}
