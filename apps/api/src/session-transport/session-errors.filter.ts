import { type ArgumentsHost, Catch, type ExceptionFilter, HttpException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { ServerResponse } from 'node:http';
import { GuestSessionLimitedError } from '../guest-sessions/guest-session.types';
import { privateHeaders } from './session-http.policy';

const errors: Record<number, readonly [string, string]> = {
  400: ['VALIDATION_ERROR', 'Invalid session request'], 401: ['SESSION_REQUIRED', 'Authentication required'],
  403: ['REQUEST_FORBIDDEN', 'Request forbidden'], 404: ['RESOURCE_NOT_FOUND', 'Resource not found'],
  405: ['METHOD_NOT_ALLOWED', 'Method not allowed'], 409: ['SESSION_ALREADY_ACTIVE', 'Session already active'],
  413: ['PAYLOAD_TOO_LARGE', 'Payload too large'], 415: ['UNSUPPORTED_MEDIA_TYPE', 'Unsupported media type'],
  429: ['BOOTSTRAP_LIMITED', 'Disposable session capacity unavailable'],
  503: ['SERVICE_UNAVAILABLE', 'Session storage unavailable'],
};
@Catch()
export class SessionErrorsFilter implements ExceptionFilter {
  catch(error: unknown, host: ArgumentsHost): void {
    const response = host.switchToHttp().getResponse<ServerResponse>();
    const requested = error instanceof GuestSessionLimitedError ? 429 : error instanceof HttpException ? error.getStatus() : 503;
    const status = errors[requested] ? requested : 503;
    const [code, message] = errors[status]!;
    privateHeaders(response); response.removeHeader('Set-Cookie');
    if (error instanceof GuestSessionLimitedError) {
      const retry = Number.isFinite(error.retryAfterSeconds) ? Math.max(1, Math.min(60, Math.ceil(error.retryAfterSeconds))) : 60;
      response.setHeader('Retry-After', String(retry));
    }
    response.statusCode = status;
    response.setHeader('Content-Type', 'application/json; charset=utf-8');
    response.end(JSON.stringify({ error: { code, message, requestId: randomUUID() } }));
  }
}
