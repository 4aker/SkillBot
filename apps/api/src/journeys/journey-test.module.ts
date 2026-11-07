import { type DynamicModule, Module } from '@nestjs/common';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { PrivateRequestGuard } from '../authorization/private-request.guard';
import { DbService } from '../db/db.service';
import { SyntheticFixtureResolver } from '../fixtures/synthetic-fixture.resolver';
import { GuestCookiePolicy } from '../guest-sessions/guest-cookie.policy';
import { GuestSessionModule } from '../guest-sessions/guest-session.module';
import { GuestSessionService } from '../guest-sessions/guest-session.service';
import type { GuestSessionOptions } from '../guest-sessions/guest-session.types';
import { JourneyController } from './journey.controller';
import { JourneyErrorsFilter } from './journey-errors.filter';
import { JourneyRepository } from './journey.repository';
import { JourneyService } from './journey.service';

export const D1_DOMAIN_DB = Symbol('D1_DOMAIN_DB');
class JourneyDbService extends DbService { protected override readonly connectionTimeoutMillis = 1000; }

/** DISCONNECTED TEST ROOT. Never imported by AppModule/main; no session bootstrap
 * exemptions, C3 module or public fixtures routes. Requires bodyParser:false,
 * no CORS/cache/earlier parser, separately approved disposable role/grants+seeds.
 */
@Module({})
export class JourneyTestModule {
  static forDisposableTest(options: GuestSessionOptions): DynamicModule {
    return {
      module: JourneyTestModule,
      imports: [GuestSessionModule.forDisposableTest(options)], controllers: [JourneyController],
      providers: [
        SyntheticFixtureResolver,
        { provide: D1_DOMAIN_DB, useFactory: () => {
          // Identity-only targeting checks, NOT grant approval or isolation proof.
          if (process.env.CI !== 'true' || process.env.GITHUB_ACTIONS !== 'true' ||
              process.env.D1_JOURNEY_TEST !== 'DISPOSABLE_CI' || process.env.PGHOST !== '127.0.0.1' ||
              process.env.PGPORT !== '5432' || process.env.PGDATABASE !== 'skillbot_s0_ci' ||
              process.env.PGUSER !== 's0_guest_app' || process.env.PGPASSWORD !== 's0_guest_app_fixture_only') {
            throw new Error('D1 requires separately approved disposable test composition');
          }
          // Separate pool SAME identity as C1; no probe/migrator/runtime grant added.
          return new JourneyDbService();
        } },
        { provide: JourneyRepository, useFactory: (db: DbService, fixtures: SyntheticFixtureResolver) =>
          new JourneyRepository(db, fixtures), inject: [D1_DOMAIN_DB, SyntheticFixtureResolver] },
        { provide: JourneyService, useFactory: (repo: JourneyRepository, fixtures: SyntheticFixtureResolver) =>
          new JourneyService(repo, fixtures), inject: [JourneyRepository, SyntheticFixtureResolver] },
        { provide: PrivateRequestGuard, useFactory: (sessions: GuestSessionService, cookies: GuestCookiePolicy) =>
          new PrivateRequestGuard(sessions, cookies, options), inject: [GuestSessionService, GuestCookiePolicy] },
        { provide: APP_GUARD, useExisting: PrivateRequestGuard },
        { provide: APP_FILTER, useClass: JourneyErrorsFilter },
      ],
    };
  }
}
