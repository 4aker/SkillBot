import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import type { HealthResponse } from '@skillbot/contracts';
import { HealthService } from './health.service';

@Controller('api/v1')
export class HealthController {
  constructor(private readonly healthService: HealthService) {}

  @Get('health')
  async health(): Promise<HealthResponse> {
    const result = await this.healthService.check();
    if (result.status !== 'ok') {
      // The object is returned as the response body, with HTTP 503.
      throw new ServiceUnavailableException(result);
    }
    return result;
  }
}
