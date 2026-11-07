import {
  BadRequestException, ForbiddenException, HttpException, MethodNotAllowedException,
} from '@nestjs/common';
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { GuestSessionOptions } from '../guest-sessions/guest-session.types';

export function headerValues(request: IncomingMessage, name: string): string[] {
  const result: string[] = [];
  for (let i = 0; i < request.rawHeaders.length; i += 2) {
    if (request.rawHeaders[i]?.toLowerCase() === name) result.push(request.rawHeaders[i + 1] ?? '');
  }
  return result;
}
export function privateHeaders(response: Pick<ServerResponse, 'setHeader' | 'removeHeader'>): void {
  response.setHeader('Cache-Control', 'no-store');
  response.setHeader('X-Content-Type-Options', 'nosniff');
  for (const name of ['ETag', 'Last-Modified', 'Access-Control-Allow-Origin', 'Access-Control-Allow-Credentials']) response.removeHeader(name);
}

/** Applies also to the two narrowly unauthenticated lifecycle cases. No C2 exemption decorator. */
export function validateSessionHeaders(request: IncomingMessage, options: GuestSessionOptions): void {
  if (request.rawHeaders.length % 2 || request.rawHeaders.reduce((n, s) => n + Buffer.byteLength(s) + 4, 0) > 16384 ||
      request.rawHeaders.some(s => [...s].some(c => c.charCodeAt(0) < 32 || c.charCodeAt(0) === 127))) throw new BadRequestException('Invalid headers');
  const origins = headerValues(request, 'origin'), hosts = headerValues(request, 'host');
  if (origins.length > 1 || (request.method !== 'GET' && origins.length !== 1) ||
      (origins.length === 1 && origins[0] !== options.cookie.origin) || hosts.length !== 1 ||
      !['127.0.0.1:3000', new URL(options.cookie.origin).host].includes(hosts[0]!)) throw new ForbiddenException('Request forbidden');
  const site = headerValues(request, 'sec-fetch-site');
  if (site.length > 1 || (site.length === 1 && site[0] !== 'same-origin') ||
      request.rawHeaders.some((s, i) => i % 2 === 0 && (s.toLowerCase() === 'forwarded' || s.toLowerCase().startsWith('x-forwarded-'))) ||
      ['cookie', 'x-csrf-token', 'x-skillbot-bootstrap'].some(name => headerValues(request, name).length > 1)) throw new ForbiddenException('Request forbidden');
  if (!['GET', 'POST', 'DELETE'].includes(request.method ?? '')) throw new MethodNotAllowedException();
  if (headerValues(request, 'x-http-method-override').length || headerValues(request, 'x-method-override').length) throw new BadRequestException('Invalid headers');
  // No query parameters (credential, JSONP, method override or otherwise).
  if (request.url?.includes('?')) throw new BadRequestException('Invalid query');
}

/** Must be composed with Nest bodyParser:false, before any body-consuming middleware.
 * Rejects already consumed streams rather than trusting parsed bodies/Content-Length.
 */
export async function validateSessionBody(request: IncomingMessage & { body?: unknown }): Promise<void> {
  if (request.body !== undefined || request.readableEnded) throw new BadRequestException('Raw body required');
  if (headerValues(request, 'content-encoding').length) throw new HttpException('Unsupported media type', 415);
  const post = request.method === 'POST';
  const types = headerValues(request, 'content-type');
  if (post && (types.length !== 1 || !/^application\/json(?:\s*;\s*charset=utf-8)?$/i.test(types[0]!))) throw new HttpException('Unsupported media type', 415);
  if (types.length > 1) throw new HttpException('Unsupported media type', 415);
  const lengths = headerValues(request, 'content-length');
  if (lengths.length > 1 || (lengths.length && !/^\d+$/.test(lengths[0]!)) ||
      (lengths.length && headerValues(request, 'transfer-encoding').length)) throw new BadRequestException('Invalid framing');
  if (lengths.length && Number(lengths[0]) > (post ? 1024 : 0)) throw new HttpException('Payload too large', 413);
  // Pause as soon as the cap is crossed. Do not drain an attacker-controlled stream.
  // Disable keepalive on refusal so unread bytes never become another request.
  const bytes = await new Promise<Buffer>((resolve, reject) => {
    const chunks: Buffer[] = []; let size = 0;
    const cleanup = () => { clearTimeout(timer); request.off('data', data); request.off('end', end); request.off('aborted', aborted); request.off('error', aborted); };
    const fail = (error: Error) => {
      cleanup(); request.pause();
      request.once('error', () => undefined); // closing a refused stream must not emit an unhandled abort
      reject(error);
    };
    const data = (chunk: Buffer) => {
      size += chunk.length;
      if (size > (post ? 1024 : 0)) { fail(new HttpException('Payload too large', 413)); return; }
      chunks.push(chunk);
    };
    const end = () => { cleanup(); resolve(Buffer.concat(chunks)); };
    const aborted = () => fail(new BadRequestException('Incomplete body'));
    const timer = setTimeout(() => fail(new BadRequestException('Incomplete body')), 1000);
    request.once('end', end); request.once('aborted', aborted); request.once('error', aborted); request.on('data', data);
  });
  if (lengths.length && bytes.length !== Number(lengths[0])) throw new BadRequestException('Invalid framing');
  if (post) {
    // Exactly the empty JSON object: rejects unknown/duplicate fields, arrays, null,
    // BOM, invalid UTF-8 and trailing JSON without a general-purpose body parser.
    if (!/^[ \t\n\r]*\{[ \t\n\r]*\}[ \t\n\r]*$/.test(bytes.toString('utf8'))) throw new BadRequestException('Empty JSON object required');
  } else if (bytes.length) throw new BadRequestException('Empty body required');
}
