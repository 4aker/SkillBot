import { BadRequestException, HttpException } from '@nestjs/common';
import type { IncomingMessage } from 'node:http';
import { headerValues } from '../session-transport/session-http.policy';

/** JSON.parse alone loses duplicate keys. Inspect bounded JSON tokens first, including
 * escaped-equivalent keys. Full grammar/value validation remains JSON.parse + strict Zod.
 */
export function parseJourneyJson(text: string): unknown {
  let at = 0;
  const ws = () => { while (/[ \t\r\n]/.test(text[at] ?? '') && at < text.length) at++; };
  const string = (): string => {
    const start = at++;
    while (at < text.length) {
      const c = text[at++];
      if (c === '\\') { at++; continue; }
      if (c === '"') return JSON.parse(text.slice(start, at)) as string;
    }
    throw new Error('Incomplete string');
  };
  const value = (depth: number): void => {
    if (depth > 8) throw new Error('Depth limit');
    ws();
    if (text[at] === '{') {
      at++; ws(); const keys = new Set<string>();
      if (text[at] !== '}') while (true) {
        ws(); if (text[at] !== '"') throw new Error('Key required');
        const key = string(); if (keys.has(key)) throw new Error('Duplicate key'); keys.add(key);
        ws(); if (text[at++] !== ':') throw new Error('Colon required');
        value(depth + 1); ws(); if (text[at] !== ',') break; at++;
      }
      if (text[at++] !== '}') throw new Error('Object incomplete');
    } else if (text[at] === '[') {
      at++; ws(); if (text[at] !== ']') while (true) { value(depth + 1); ws(); if (text[at] !== ',') break; at++; }
      if (text[at++] !== ']') throw new Error('Array incomplete');
    } else if (text[at] === '"') { string(); }
    else {
      const start = at; while (at < text.length && !/[\s,}\]]/.test(text[at]!)) at++;
      if (at === start) throw new Error('Value required');
    }
  };
  try { value(0); ws(); if (at !== text.length) throw new Error('Trailing JSON'); return JSON.parse(text) as unknown; }
  catch { throw new BadRequestException('Invalid journey JSON'); }
}

/** Only with bodyParser:false and unchanged C2 guard before controller. */
export async function readJourneyBody(request: IncomingMessage & { body?: unknown }): Promise<unknown> {
  if (request.body !== undefined || request.readableEnded) throw new BadRequestException('Raw body required');
  if (headerValues(request, 'content-encoding').length) throw new HttpException('Unsupported media type', 415);
  const post = request.method === 'POST', max = post ? 8192 : 0;
  const types = headerValues(request, 'content-type'), lengths = headerValues(request, 'content-length');
  if (types.length > 1 || (post && (types.length !== 1 || !/^application\/json(?:\s*;\s*charset=utf-8)?$/i.test(types[0]!)))) {
    throw new HttpException('Unsupported media type', 415);
  }
  if (lengths.length > 1 || (lengths.length && !/^\d+$/.test(lengths[0]!)) ||
      (lengths.length && headerValues(request, 'transfer-encoding').length)) throw new BadRequestException('Invalid framing');
  if (lengths.length && Number(lengths[0]) > max) throw new HttpException('Payload too large', 413);
  const bytes = await new Promise<Buffer>((resolve, reject) => {
    const chunks: Buffer[] = []; let size = 0;
    const cleanup = () => { clearTimeout(timer); request.off('data', data); request.off('end', end); request.off('error', abort); request.off('aborted', abort); };
    const fail = (error: Error) => { cleanup(); request.pause(); request.once('error', () => undefined); reject(error); };
    const data = (chunk: Buffer) => { size += chunk.length; if (size > max) fail(new HttpException('Payload too large', 413)); else chunks.push(chunk); };
    const end = () => { cleanup(); resolve(Buffer.concat(chunks)); };
    const abort = () => fail(new BadRequestException('Incomplete body'));
    const timer = setTimeout(abort, 1000);
    request.on('data', data); request.once('end', end); request.once('error', abort); request.once('aborted', abort);
  });
  if (lengths.length && Number(lengths[0]) !== bytes.length) throw new BadRequestException('Invalid framing');
  if (!post) return undefined;
  let text: string;
  try { text = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes); }
  catch { throw new BadRequestException('Invalid JSON encoding'); }
  return parseJourneyJson(text);
}
