import { type ArgumentsHost, Catch, type ExceptionFilter, HttpException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { ServerResponse } from 'node:http';
import { ErrorResponseSchema } from '@skillbot/contracts';
import { privateHeaders } from '../session-transport/session-http.policy';

const errors: Record<number, readonly [string, string]> = {
  400: ['VALIDATION_ERROR', 'Invalid or ambiguous synthetic journey input'],
  401: ['SESSION_REQUIRED', 'Authentication required'], 403: ['REQUEST_FORBIDDEN', 'Request forbidden'],
  404: ['RESOURCE_NOT_FOUND', 'Resource not found'], 405: ['REQUEST_FORBIDDEN', 'Method not allowed'],
  413: ['VALIDATION_ERROR', 'Request too large'], 415: ['VALIDATION_ERROR', 'JSON content type required'],
  503: ['SERVICE_UNAVAILABLE', 'Journey storage unavailable'],
};
@Catch()
export class JourneyErrorsFilter implements ExceptionFilter {
  catch(error: unknown, host: ArgumentsHost) {
    const response = host.switchToHttp().getResponse<ServerResponse>();
    const requested = error instanceof HttpException ? error.getStatus() : 503;
    const status = errors[requested] ? requested : 503;
    const [code, message] = errors[status]!;
    const body = ErrorResponseSchema.parse({ error: { code, message, requestId: randomUUID() } });
    privateHeaders(response); response.removeHeader('Set-Cookie');
    // Unread/malformed streams cannot poison another keep-alive request.
    response.shouldKeepAlive = false; response.setHeader('Connection', 'close');
    response.statusCode = status; response.setHeader('Content-Type', 'application/json; charset=utf-8');
    response.end(JSON.stringify(body));
  }
}
