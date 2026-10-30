import { ServiceUnavailableException } from '@nestjs/common';
import { describe, expect, it } from 'vitest';
import type { DbService } from '../db/db.service';
import { HealthController } from './health.controller';
import { HealthService } from './health.service';

function fakeDb(ping: () => Promise<void>): DbService {
  return { ping } as unknown as DbService;
}

describe('HealthService', () => {
  it('reports ok when the database answers SELECT 1', async () => {
    const service = new HealthService(fakeDb(async () => undefined));
    const result = await service.check();

    expect(result.service).toBe('skillbot-api');
    expect(result.status).toBe('ok');
    expect(result.db).toBe('up');
    expect(Date.parse(result.checkedAt)).not.toBeNaN();
  });

  it('reports degraded when the database is unreachable', async () => {
    const service = new HealthService(
      fakeDb(async () => {
        throw new Error('connection refused');
      }),
    );
    const result = await service.check();

    expect(result.status).toBe('degraded');
    expect(result.db).toBe('down');
  });
});

describe('HealthController', () => {
  it('returns the payload unchanged when healthy', async () => {
    const controller = new HealthController(new HealthService(fakeDb(async () => undefined)));
    const result = await controller.health();
    expect(result.status).toBe('ok');
  });

  it('raises HTTP 503 with the degraded payload when the database is down', async () => {
    const controller = new HealthController(
      new HealthService(
        fakeDb(async () => {
          throw new Error('connection refused');
        }),
      ),
    );

    await expect(controller.health()).rejects.toBeInstanceOf(ServiceUnavailableException);

    try {
      await controller.health();
      expect.unreachable('expected ServiceUnavailableException');
    } catch (error) {
      const exception = error as ServiceUnavailableException;
      expect(exception.getStatus()).toBe(503);
      expect(exception.getResponse()).toMatchObject({ status: 'degraded', db: 'down' });
    }
  });
});
