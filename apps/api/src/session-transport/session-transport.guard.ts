import {
  type CanActivate, type ExecutionContext, ForbiddenException, HttpException, Inject, Injectable, NotFoundException,
} from '@nestjs/common';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { PrivateRequestGuard } from '../authorization/private-request.guard';
import { GuestCookiePolicy } from '../guest-sessions/guest-cookie.policy';
import { GUEST_SESSION_OPTIONS, type GuestSessionOptions } from '../guest-sessions/guest-session.types';
import { headerValues, privateHeaders, validateSessionBody, validateSessionHeaders } from './session-http.policy';

@Injectable()
export class SessionTransportGuard implements CanActivate {
  constructor(
    @Inject(PrivateRequestGuard) private readonly privateGuard: PrivateRequestGuard,
    @Inject(GuestCookiePolicy) private readonly cookies: GuestCookiePolicy,
    @Inject(GUEST_SESSION_OPTIONS) private readonly options: GuestSessionOptions,
  ) {}
  async canActivate(context: ExecutionContext): Promise<boolean> {
    const http = context.switchToHttp();
    const request = http.getRequest<IncomingMessage & { method: string }>();
    const response = http.getResponse<ServerResponse>();
    privateHeaders(response);
    // This disconnected composition is session-only. Never a skip-auth decorator on
    // C2's private APP_GUARD, never mounted into the health/domain application.
    const path = request.url?.split('?')[0];
    const create = request.method === 'POST' && path === '/api/v1/guest-sessions';
    const current = request.method === 'GET' && path === '/api/v1/guest-sessions/current';
    const rotate = request.method === 'POST' && path === '/api/v1/guest-sessions/rotate';
    const revoke = request.method === 'DELETE' && path === '/api/v1/guest-sessions/current';
    try {
      validateSessionHeaders(request, this.options);
      if (!create && !current && !rotate && !revoke) throw new NotFoundException('Resource not found');
      await validateSessionBody(request);
    } catch (error) {
      response.shouldKeepAlive = false; response.setHeader('Connection', 'close'); throw error;
    }
    if (create) {
      if (headerValues(request, 'x-skillbot-bootstrap').length !== 1 || headerValues(request, 'x-skillbot-bootstrap')[0] !== '1') throw new ForbiddenException('Request forbidden');
      return true; // only explicit bootstrap; C1 admission/budget remains authoritative
    }
    if (revoke && !headerValues(request, 'cookie').length) return true;
    // A Cookie header without the selected cookie is NOT the no-cookie exception.
    // Malformed/stale values follow C2's401 policy, never a successful logout.
    if (!this.cookies.read(headerValues(request, 'cookie'))) throw new HttpException('Authentication required', 401);
    return this.privateGuard.canActivate(context);
  }
}
