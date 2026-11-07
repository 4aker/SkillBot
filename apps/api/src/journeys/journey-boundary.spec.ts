import 'reflect-metadata';
import { MODULE_METADATA } from '@nestjs/common/constants';
import { describe, expect, it } from 'vitest';
import { AppModule } from '../app.module';
import { HealthController } from '../health/health.controller';
import { JourneyController } from './journey.controller';
import { JourneyTestModule } from './journey-test.module';
import { SessionTransportModule } from '../session-transport/session-transport.module';

describe('D1 disconnected source graph — NOT RUN', () => {
  it('production AppModule remains health-only with no session/D1 imports', () => {
    expect(Reflect.getMetadata(MODULE_METADATA.CONTROLLERS, AppModule)).toEqual([HealthController]);
    const imports = Reflect.getMetadata(MODULE_METADATA.IMPORTS, AppModule) ?? [];
    expect(imports).not.toContain(JourneyTestModule); expect(imports).not.toContain(SessionTransportModule);
  });
  it('only explicit disposable root registers JourneyController', () => {
    const module = JourneyTestModule.forDisposableTest({ profile: 'disposable-test', ttlSeconds: 60,
      cookie: { profile: 'loopback-http', origin: 'http://127.0.0.1:5173', apiBindHost: '127.0.0.1' } });
    expect(module.controllers).toEqual([JourneyController]);
    expect(module.imports).toHaveLength(1);
  });
});
