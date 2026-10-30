import { Injectable } from '@nestjs/common';
import type { HealthResponse } from '@skillbot/contracts';
import { DbService } from '../db/db.service';

@Injectable()
export class HealthService {
  constructor(private readonly db: DbService) {}

  async check(): Promise<HealthResponse> {
    const checkedAt = new Date().toISOString();
    try {
      await this.db.ping();
      return { status: 'ok', db: 'up', service: 'skillbot-api', checkedAt };
    } catch {
      return { status: 'degraded', db: 'down', service: 'skillbot-api', checkedAt };
    }
  }
}
