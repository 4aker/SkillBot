import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer as httpServer, request } from 'node:http';
import { fileURLToPath } from 'node:url';

const requested = process.env.C123_INTEGRATION_TEST === 'DISPOSABLE_CI';
const allowed = requested && process.env.CI === 'true' && process.env.GITHUB_ACTIONS === 'true' &&
  process.env.PGHOST === '127.0.0.1' && process.env.PGPORT === '5432' && process.env.PGDATABASE === 'skillbot_s0_ci' &&
  process.env.PGUSER === 's0_guest_app' && process.env.PGPASSWORD === 's0_guest_app_fixture_only';
if (requested && !allowed) throw new Error('Proxy integration requires approved disposable CI identity');
let api, vite;
const hits = [];
const origin = 'http://127.0.0.1:5173';
const cookie = 'skillbot_guest_dev=synthetic-proxy-fixture';
before(async () => {
  if (!allowed) return;
  // Actual loopback HTTP fixture, NOT a mocked proxy function. It reflects only
  // synthetic values to this process. Nest/C1 auth is tested in the separate suite.
  api = httpServer((req, res) => {
    hits.push({ method: req.method, url: req.url, headers: req.headers });
    res.setHeader('Cache-Control', 'no-store');
    if (req.url.includes('?')) { res.writeHead(400); res.end('query denied'); return; }
    if (req.headers.origin !== origin || req.headers.host !== '127.0.0.1:5173' || req.headers['x-forwarded-host']) {
      res.writeHead(403); res.end('forbidden'); return;
    }
    res.setHeader('Set-Cookie', `${cookie}; Path=/; HttpOnly; SameSite=Lax`);
    res.writeHead(req.method === 'DELETE' ? 204 : 200); res.end(req.method === 'DELETE' ? undefined : 'synthetic relay');
  });
  await new Promise((resolve, reject) => { api.once('error', reject); api.listen(3000, '127.0.0.1', resolve); });
  const { createServer } = await import('vite');
  vite = await createServer({ root: fileURLToPath(new URL('..', import.meta.url)),
    configFile: fileURLToPath(new URL('../vite.config.ts', import.meta.url)), clearScreen: false, logLevel: 'silent' });
  // No target/host/port/proxy override: load production config as actually used.
  await vite.listen();
  assert.equal(api.address().address, '127.0.0.1'); assert.equal(vite.httpServer.address().address, '127.0.0.1');
  assert.equal(vite.config.server.host, '127.0.0.1'); assert.equal(vite.config.server.port, 5173);
  assert.equal(vite.config.server.strictPort, true);
}, { timeout: 15000 });
after(async () => {
  await vite?.close();
  if (api?.listening) await new Promise(resolve => api.close(resolve));
});
function call(method, path, headers = {}) {
  return new Promise((resolve, reject) => {
    const req = request({ host: '127.0.0.1', port: 5173, method, path,
      headers: { Host: '127.0.0.1:5173', Origin: origin, Cookie: cookie, ...headers } }, res => {
      let text = ''; res.setEncoding('utf8'); res.on('data', part => { text += part; });
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, text }));
    });
    req.setTimeout(3000, () => req.destroy(new Error('bounded proxy request timeout')));
    req.on('error', reject); req.end();
  });
}
test('proxy relays methods path Host Origin and synthetic cookie without forwarded injection', { skip: !allowed }, async () => {
  for (const method of ['GET', 'POST', 'DELETE']) {
    const result = await call(method, '/api/v1/guest-sessions/current');
    assert.equal(result.status, method === 'DELETE' ? 204 : 200);
    const hit = hits.at(-1); assert.equal(hit.method, method); assert.equal(hit.url, '/api/v1/guest-sessions/current');
    assert.equal(hit.headers.host, '127.0.0.1:5173'); assert.equal(hit.headers.origin, origin); assert.equal(hit.headers.cookie, cookie);
    for (const key of ['forwarded', 'x-forwarded-host', 'x-forwarded-for', 'x-forwarded-proto']) assert.equal(hit.headers[key], undefined);
    assert.deepEqual(result.headers['set-cookie'], [`${cookie}; Path=/; HttpOnly; SameSite=Lax`]);
  }
});
test('proxy preserves query for authoritative denial and does not proxy prefix lookalikes', { skip: !allowed }, async () => {
  const query = await call('GET', '/api/v1/guest-sessions/current?token=synthetic');
  assert.equal(query.status, 400); assert.equal(hits.at(-1).url, '/api/v1/guest-sessions/current?token=synthetic');
  const before = hits.length; await call('GET', '/api/v10/not-api'); assert.equal(hits.length, before);
});
test('proxy does not cache conditional session responses and relays origin/forwarded denials', { skip: !allowed }, async () => {
  for (let i = 0; i < 2; i++) {
    const before = hits.length;
    const result = await call('GET', '/api/v1/guest-sessions/current', { 'If-None-Match': '*' });
    assert.equal(result.status, 200); assert.equal(result.headers['cache-control'], 'no-store');
    assert.equal(result.headers.etag, undefined); assert.equal(hits.length, before + 1);
  }
  assert.equal((await call('POST', '/api/v1/guest-sessions', { Host: 'evil.invalid' })).status, 403);
  assert.equal((await call('POST', '/api/v1/guest-sessions', { Origin: 'http://localhost:5173' })).status, 403);
  assert.equal((await call('POST', '/api/v1/guest-sessions', { 'X-Forwarded-Host': 'evil.invalid' })).status, 403);
});
test('proxy fails closed when loopback upstream is unavailable without stale success or cookie', { skip: !allowed }, async () => {
  await new Promise(resolve => api.close(resolve));
  const result = await call('GET', '/api/v1/guest-sessions/current');
  assert(result.status >= 500); assert.equal(result.headers['set-cookie'], undefined); assert.notEqual(result.text, 'synthetic relay');
});
