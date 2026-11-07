// Shared fixture-output boundary. Never upload raw worker stdout, env or PG rows.
export const cutoff = Date.parse('2026-11-07T21:59:00Z');
export function inWindow() { return Date.now() < cutoff; }
export function sanitize(text) {
  return String(text)
    .replace(/(?:Cookie|Set-Cookie|X-CSRF-Token|PGPASSWORD|S0_PGPASSWORD)\s*[:=][^\r\n]*/gi, '[REDACTED HEADER/FIXTURE]')
    .replace(/postgres(?:ql)?:\/\/[^\s]+/gi, '[REDACTED CONNECTION]')
    .replace(/\b[A-Za-z0-9_-]{43}\b/g, '[REDACTED TOKEN OR PROOF]')
    .replace(/\b[0-9a-f]{64}\b/gi, '[REDACTED DIGEST]')
    .replace(/s0_(?:disposable|guest_app|guest|c2_probe)_fixture_only|c1_fixture_admin_only/g, '[REDACTED FIXTURE]');
}
