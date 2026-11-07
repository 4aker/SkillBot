import {
  BadRequestException, type CanActivate, type ExecutionContext, ForbiddenException,
  Inject, Injectable, MethodNotAllowedException, ServiceUnavailableException, UnauthorizedException,
} from '@nestjs/common';
import { GuestCookiePolicy } from '../guest-sessions/guest-cookie.policy';
import { GuestSessionService } from '../guest-sessions/guest-session.service';
import { GUEST_SESSION_OPTIONS, type GuestSessionOptions } from '../guest-sessions/guest-session.types';
import { guestTokenDigest } from '../guest-sessions/guest-token';
import { clearRequestContext, issueContext, requestContext } from './authorization-context';
import { csrfProof, verifyCsrf } from './csrf-proof';

export interface PrivateRequest {
  method: string;
  rawHeaders: string[];
}
export interface PrivateResponse {
  setHeader(name: string, value: string): unknown;
  removeHeader(name: string): unknown;
}
function values(request: PrivateRequest, name: string): string[] {
  const result: string[] = [];
  for (let i = 0; i < request.rawHeaders.length; i += 2) {
    if (request.rawHeaders[i]?.toLowerCase() === name) result.push(request.rawHeaders[i + 1] ?? '');
  }
  return result;
}

/** Apply as default guard for a private application composition; no public bypass decorator. */
@Injectable()
export class PrivateRequestGuard implements CanActivate {
  private readonly origin: string;
  constructor(
    private readonly sessions: GuestSessionService,
    private readonly cookies: GuestCookiePolicy,
    @Inject(GUEST_SESSION_OPTIONS) options: GuestSessionOptions,
  ) {
    this.origin = options.cookie.origin;
    // Reuse the validated explicit profile rather than trusting Host/forwarded proto.
    new GuestCookiePolicy(options);
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const http = context.switchToHttp();
    const request = http.getRequest<PrivateRequest>();
    const response = http.getResponse<PrivateResponse>();
    clearRequestContext(request);
    // Set before every rejection, not an interceptor that runs only after guards.
    response.setHeader('Cache-Control', 'no-store');
    response.setHeader('X-Content-Type-Options', 'nosniff');
    for (const name of ['ETag', 'Last-Modified', 'Access-Control-Allow-Origin', 'Access-Control-Allow-Credentials']) {
      response.removeHeader(name);
    }
    const method = request.method;
    if (!['GET', 'POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) throw new MethodNotAllowedException();
    const mutation = method !== 'GET'; // HEAD/OPTIONS never dispatch a private body/proof.
    if (request.rawHeaders.length % 2 !== 0 || request.rawHeaders.reduce((n, s) => n + Buffer.byteLength(s) + 4, 0) > 16384 ||
        request.rawHeaders.some(s => [...s].some(c => c.charCodeAt(0) < 32 || c.charCodeAt(0) === 127))) {
      throw new BadRequestException('Invalid request headers');
    }
    const origin = values(request, 'origin');
    if (origin.length > 1 || (mutation && origin.length !== 1) ||
        (origin.length === 1 && origin[0] !== this.origin)) throw new ForbiddenException('Request forbidden');
    const site = values(request, 'sec-fetch-site');
    if (site.length > 1 || (site.length === 1 && site[0] !== 'same-origin')) throw new ForbiddenException('Request forbidden');
    const host = values(request, 'host');
    // Fixed loopback API host and fixed browser host for future same-origin proxy only.
    if (host.length !== 1 || !['127.0.0.1:3000', new URL(this.origin).host].includes(host[0]!)) {
      throw new ForbiddenException('Request forbidden');
    }
    if (values(request, 'forwarded').length || request.rawHeaders.some((s, i) =>
      i % 2 === 0 && s.toLowerCase().startsWith('x-forwarded-'))) throw new ForbiddenException('Request forbidden');
    const csrf = values(request, 'x-csrf-token');
    if (csrf.length > 1) throw new ForbiddenException('Request forbidden');
    const token = this.cookies.read(values(request, 'cookie'));
    if (!token) throw new UnauthorizedException('Authentication required');
    let session;
    try { session = await this.sessions.resolve(token); }
    catch { throw new ServiceUnavailableException('Session storage unavailable'); }
    if (!session) throw new UnauthorizedException('Authentication required');
    const expiry = session.expiresAt.toISOString();
    const expected = csrfProof(token, session.ownerId, expiry, this.origin);
    if (mutation && !verifyCsrf(csrf[0], expected)) throw new ForbiddenException('Request forbidden');
    issueContext(request, { ownerId: session.ownerId, expiresAt: expiry, digest: guestTokenDigest(token), mutation });
    return true;
  }

  /** Trusted C3 read transport may call after guard; no CSRF endpoint added by C2. */
  async proofForCurrent(request: PrivateRequest): Promise<string> {
    requestContext(request); // reject callers not admitted by guard
    if (request.method !== 'GET') throw new ForbiddenException('Request forbidden');
    const token = this.cookies.read(values(request, 'cookie'));
    if (!token) throw new UnauthorizedException('Authentication required');
    let session;
    try { session = await this.sessions.resolve(token); }
    catch { throw new ServiceUnavailableException('Session storage unavailable'); }
    if (!session) throw new UnauthorizedException('Authentication required');
    return csrfProof(token, session.ownerId, session.expiresAt.toISOString(), this.origin);
  }
}
