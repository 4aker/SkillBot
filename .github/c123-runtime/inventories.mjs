// Exact C123 titles unchanged from PR15; D1 titles from accepted 7ca67fce.
// Bound together on integration SUBJECT 4ccf0ba48856fad979790b0dfb74795b727317d2.
export const inventories = {
  'd1-real-db-http': [
    'both A and B persist an unselected journey, explicit selection same fixture/target and owner',
    'guest B cannot read/select guest A: foreign and unknown404 same safe envelope excluding correlation id',
    'invalid/missing cookie401 and wrong Origin/proof403 do not allocate',
    'unknown/ambiguous/forged/duplicate/oversized input never allocates orphan resources',
    'query/body-owner/method override and unsupported media cannot bypass strict DTOs',
    'wrong revision/foreign fixture/forged target denied, original unselected journey unchanged',
    'real transaction failure after INSERT rolls back without orphan row or success',
    'real expired/revoked guest denied; stale server context rechecked before SQL write',
  ],
  'c1-concurrency': [
    'two concurrent rotate calls yield exactly one winner, same owner/expiry, old digest invalid',
    'rotate first: stale revoke cannot revoke winning new token or fall back to UUID',
    'revoke first: rotate cannot resurrect token, repeat revoke loses',
    'concurrent rotate/revoke has one winner and never resurrects a revoked session',
    'unknown and already-expired credentials cannot resolve, rotate or revoke',
    'expiry while waiting for row lock is rechecked using post-lock server time',
    'unique digest collision rolls back rotation, keeping original credential and owner active',
  ],
  'c3-vite-proxy': [
    'proxy relays methods path Host Origin and synthetic cookie without forwarded injection',
    'proxy preserves query for authoritative denial and does not proxy prefix lookalikes',
    'proxy does not cache conditional session responses and relays origin/forwarded denials',
    'proxy fails closed when loopback upstream is unavailable without stale success or cookie',
  ],
  'c2-real-owner-sql': [
    'real owner SELECTs authorize own four resource chains and reveal only authorized boolean',
    'foreign unknown and parent substitutions return indistinguishable404 without unscoped fallback',
    'owned A cannot authorize foreign guest_sessions SQL table owner or callback escapes',
    'actual ACLs keep guest runtime domain-blind and probe narrowly locked without DDL or domain writes',
    'guard-authenticated context becomes invalid after real C1 rotate revoke or server expiry',
    'digest lock waiter observes committed expiry or changed digest then rolls back without COMMIT',
    'C1 revoke waits behind C2 digest lock and cannot resurrect or bypass current credential',
  ],
  'c3-real-db-http': [
    'real bootstrap current rotate revoke preserve owner expiry and commit-backed cookie state',
    'real expired revoked unknown and no-cookie requests never recreate or clear credentials',
    'real auth Origin CSRF Host active-create and parser failures deny without DB mutation',
    'real concurrent rotate and revoke have one winner with no stale Set-Cookie or resurrection',
    'real advisory lock contention returns bounded429 with no allocation or cookie',
    'real COMMIT barrier withholds response until visible commit and SQL failure returns503 rollback',
    'aborted raw body allocates no row and does not poison the next authenticated connection',
  ],
};
