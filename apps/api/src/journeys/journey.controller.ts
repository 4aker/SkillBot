import { BadRequestException, Controller, Get, Inject, Post, Req, Res, Param } from '@nestjs/common';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { ResolvedJourneyResponseSchema } from '@skillbot/contracts';
import { requestContext } from '../authorization/authorization-context';
import { headerValues, privateHeaders } from '../session-transport/session-http.policy';
import { readJourneyBody } from './journey-http.policy';
import { JourneyService } from './journey.service';

/** Private handlers registered ONLY by disconnected D1 test composition. */
@Controller('api/v1/journeys')
export class JourneyController {
  constructor(@Inject(JourneyService) private readonly journeys: JourneyService) {}
  private policy(request: IncomingMessage) {
    if (request.url?.includes('?') || headerValues(request, 'x-http-method-override').length ||
        headerValues(request, 'x-method-override').length) throw new BadRequestException('Invalid journey request');
  }
  private send(response: ServerResponse, status: number, result: unknown) {
    // Raw end bypasses Express conditional freshness/ETag => never private304.
    const body = ResolvedJourneyResponseSchema.parse(result);
    privateHeaders(response); response.removeHeader('Set-Cookie');
    response.statusCode = status; response.setHeader('Content-Type', 'application/json; charset=utf-8');
    response.end(JSON.stringify(body));
  }
  @Post()
  async create(@Req() request: IncomingMessage, @Res() response: ServerResponse) {
    this.policy(request);
    this.send(response, 201, await this.journeys.create(requestContext(request), await readJourneyBody(request)));
  }
  @Get(':journeyId')
  async read(@Req() request: IncomingMessage, @Res() response: ServerResponse, @Param('journeyId') id: string) {
    this.policy(request); await readJourneyBody(request);
    this.send(response, 200, await this.journeys.read(requestContext(request), id));
  }
  @Post(':journeyId/selection')
  async select(@Req() request: IncomingMessage, @Res() response: ServerResponse, @Param('journeyId') id: string) {
    this.policy(request);
    this.send(response, 200, await this.journeys.select(requestContext(request), id, await readJourneyBody(request)));
  }
}
