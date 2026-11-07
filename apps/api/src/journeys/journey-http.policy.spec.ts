import { describe, expect, it } from 'vitest';
import { PassThrough, Readable } from 'node:stream';
import type { IncomingMessage } from 'node:http';
import { parseJourneyJson, readJourneyBody } from './journey-http.policy';
function request(text: string, headers = ['Content-Type', 'application/json']) {
  return Object.assign(Readable.from([Buffer.from(text)]), { method: 'POST', rawHeaders: headers }) as unknown as IncomingMessage;
}
describe('D1 bounded raw JSON — NOT RUN', () => {
  it('accepts strict valid input and escaped text', async () => {
    expect(await readJourneyBody(request('{"entryPath":"A","intent":"meeting"}'))).toEqual({ entryPath: 'A', intent: 'meeting' });
    expect(parseJourneyJson('{"intent":"quote: \\\"meeting\\\""}')).toEqual({ intent: 'quote: "meeting"' });
  });
  it.each(['{"entryPath":"A","entryPath":"B"}', '{"intent":"a","\\u0069ntent":"b"}',
    '{"knownSkill":{"kind":"URL","kind":"IDENTITY"}}', '{"x":1,}', '\ufeff{}', '{}{}', '['])('rejects duplicate/malformed JSON %s', text => {
    expect(() => parseJourneyJson(text)).toThrow();
  });
  it('aborted raw body rejects before any domain operation', async () => {
    const stream = new PassThrough();
    const incoming = Object.assign(stream, { method: 'POST', rawHeaders: ['Content-Type', 'application/json'] }) as unknown as IncomingMessage;
    const result = readJourneyBody(incoming);
    stream.write('{"entryPath":"A",'); stream.emit('aborted');
    await expect(result).rejects.toMatchObject({ status: 400 }); stream.destroy();
  });
  it('refuses actual stream oversize, unsupported media and consumed parser', async () => {
    await expect(readJourneyBody(request('x'.repeat(8193)))).rejects.toMatchObject({ status: 413 });
    await expect(readJourneyBody(request('{}', ['Content-Type', 'text/plain']))).rejects.toMatchObject({ status: 415 });
    await expect(readJourneyBody(Object.assign(request('{}'), { body: {} }))).rejects.toThrow();
  });
});
