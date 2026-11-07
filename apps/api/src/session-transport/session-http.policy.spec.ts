import { PassThrough } from 'node:stream';
import type { IncomingMessage } from 'node:http';
import { describe, expect, it } from 'vitest';
import { validateSessionBody, validateSessionHeaders } from './session-http.policy';
import type { GuestSessionOptions } from '../guest-sessions/guest-session.types';
const options: GuestSessionOptions = { profile: 'disposable-test', ttlSeconds: 60,
  cookie: { profile: 'loopback-http', origin: 'http://127.0.0.1:5173', apiBindHost: '127.0.0.1' } };
function input(method = 'POST', rawHeaders = ['Host', '127.0.0.1:5173', 'Origin', options.cookie.origin, 'Content-Type', 'application/json']) {
  return Object.assign(new PassThrough(), { method, url: '/api/v1/guest-sessions', rawHeaders }) as unknown as IncomingMessage;
}
describe('C3 bounded raw transport policy — source only', () => {
  it.each(['{}', ' \n{\r\n}\t '])('accepts only empty JSON object %s', async body => {
    const request = input(); const done = validateSessionBody(request); request.emit('data', Buffer.from(body)); request.emit('end');
    await expect(done).resolves.toBeUndefined();
  });
  it.each(['', 'null', '[]', '{"ownerId":"x"}', '{"token":"x"}', '{"expiresAt":0}', '{}{}', '\ufeff{}', '{\u00a0}'])('rejects JSON shape %s', async body => {
    const request = input(); const done = validateSessionBody(request); request.emit('data', Buffer.from(body)); request.emit('end');
    await expect(done).rejects.toMatchObject({ status: 400 });
  });
  it('bounds actual bytes with no Content-Length and does not trust short declaration', async () => {
    for (const extra of [[], ['Content-Length', '2']]) {
      const request = input(); request.rawHeaders.push(...extra);
      const done = validateSessionBody(request); request.emit('data', Buffer.alloc(1025, 32));
      await expect(done).rejects.toMatchObject({ status: 413 });
    }
  });
  it.each(['text/plain', 'application/x-www-form-urlencoded', 'multipart/form-data', 'application/json; charset=latin1'])('rejects media %s', async value => {
    const request = input(); request.rawHeaders[5] = value;
    await expect(validateSessionBody(request)).rejects.toMatchObject({ status: 415 });
  });
  it('rejects encoding, framing ambiguity, parsed body and DELETE data', async () => {
    const encoded = input(); encoded.rawHeaders.push('Content-Encoding', 'gzip');
    await expect(validateSessionBody(encoded)).rejects.toMatchObject({ status: 415 });
    const duplicate = input(); duplicate.rawHeaders.push('Content-Length', '2', 'Content-Length', '2');
    await expect(validateSessionBody(duplicate)).rejects.toMatchObject({ status: 400 });
    const parsed = Object.assign(input(), { body: {} });
    await expect(validateSessionBody(parsed)).rejects.toMatchObject({ status: 400 });
    const del = input('DELETE'); const done = validateSessionBody(del); del.emit('data', Buffer.from('{}'));
    await expect(done).rejects.toMatchObject({ status: 413 });
  });
  it('rejects origin/host/forwarded/query/header ambiguity without state work', () => {
    for (const headers of [
      ['Host', '127.0.0.1:5173'],
      ['Host', '127.0.0.1:5173', 'Origin', 'null'],
      ['Host', 'localhost:5173', 'Origin', options.cookie.origin],
      ['Host', 'evil.test', 'Origin', options.cookie.origin],
      ['Host', '127.0.0.1:5173', 'Origin', options.cookie.origin, 'X-Forwarded-Host', 'evil.test'],
      ['Host', '127.0.0.1:5173', 'Origin', options.cookie.origin, 'Sec-Fetch-Site', 'same-site'],
      ['Host', '127.0.0.1:5173', 'Origin', options.cookie.origin, 'Origin', options.cookie.origin],
    ]) expect(() => validateSessionHeaders(input('POST', headers), options)).toThrow();
    const request = input('GET'); request.url += '?token=forbidden';
    expect(() => validateSessionHeaders(request, options)).toThrow();
    const huge = input(); huge.rawHeaders.push('X-Padding', 'x'.repeat(16384));
    expect(() => validateSessionHeaders(huge, options)).toThrow();
  });
});
