import { Controller, Delete, Get, HttpCode, HttpException, Inject, Post, Req, Res, UnauthorizedException } from '@nestjs/common';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { CurrentSessionResponseSchema, PublicSessionResponseSchema } from '@skillbot/contracts';
import { contextState, requestContext } from '../authorization/authorization-context';
import { PrivateRequestGuard } from '../authorization/private-request.guard';
import { GuestCookiePolicy } from '../guest-sessions/guest-cookie.policy';
import { GuestSessionService } from '../guest-sessions/guest-session.service';
import { headerValues } from './session-http.policy';

/** SOURCE ONLY. Never imported into production AppModule/main. */
@Controller('api/v1/guest-sessions')
export class SessionController {
  constructor(
    @Inject(GuestSessionService) private readonly sessions: GuestSessionService,
    @Inject(GuestCookiePolicy) private readonly cookies: GuestCookiePolicy,
    @Inject(PrivateRequestGuard) private readonly privateGuard: PrivateRequestGuard,
  ) {}
  @Post()
  async create(@Req() request: IncomingMessage, @Res() response: ServerResponse): Promise<void> {
    const token = this.cookies.read(headerValues(request, 'cookie'));
    if (token && await this.sessions.resolve(token)) throw new HttpException('Session already active', 409);
    const committed = await this.sessions.create();
    const json = JSON.stringify(PublicSessionResponseSchema.parse(committed.publicDto()));
    response.statusCode = 201;
    response.setHeader('Content-Type', 'application/json; charset=utf-8');
    response.setHeader('Set-Cookie', committed.cookieHeader());
    response.end(json);
  }
  @Get('current')
  async current(@Req() request: IncomingMessage, @Res() response: ServerResponse): Promise<void> {
    const principal = contextState(requestContext(request));
    const csrfToken = await this.privateGuard.proofForCurrent(request as IncomingMessage & { method: string });
    const json = JSON.stringify(CurrentSessionResponseSchema.parse({ active: true, expiresAt: principal.expiresAt, csrfToken }));
    response.statusCode = 200;
    response.setHeader('Content-Type', 'application/json; charset=utf-8');
    response.end(json); // native end: bypass Express ETag/freshness/conditional304 behavior
  }
  @Post('rotate') @HttpCode(200)
  async rotate(@Req() request: IncomingMessage, @Res() response: ServerResponse): Promise<void> {
    requestContext(request); // fail closed if called without guard composition
    const committed = await this.sessions.rotate(this.cookies.read(headerValues(request, 'cookie')));
    if (!committed) throw new UnauthorizedException('Authentication required');
    const json = JSON.stringify(PublicSessionResponseSchema.parse(committed.publicDto()));
    response.statusCode = 200;
    response.setHeader('Content-Type', 'application/json; charset=utf-8');
    response.setHeader('Set-Cookie', committed.cookieHeader());
    response.end(json);
  }
  @Delete('current') @HttpCode(204)
  async revoke(@Req() request: IncomingMessage, @Res() response: ServerResponse): Promise<void> {
    if (!headerValues(request, 'cookie').length) {
      response.statusCode = 204; response.end(); return; // Origin/body guarded; no cookie effect
    }
    requestContext(request);
    const committed = await this.sessions.revoke(this.cookies.read(headerValues(request, 'cookie')));
    if (!committed) throw new UnauthorizedException('Authentication required');
    response.statusCode = 204;
    response.setHeader('Set-Cookie', committed.cookieHeader());
    response.end();
  }
}
