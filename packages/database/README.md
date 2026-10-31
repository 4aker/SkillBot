# S0-B database foundation — CI execution only

Source: [accepted matrix](../../work/task-15/S0-B_SCHEMA_DTO_MATRIX.md), technical pass on `c9582b5`, TASK README §23 at `ec97285d74c0cafc09b2b6ac8a95ee956f789190`.

## Safety / Windows runbook

Local persistent `skillbot_s0_dev` DDL, grants, role/database creation and data removal are **NOT AUTHORIZED**. Do not run SQL files with psql locally. No automatic startup migrations or `.env` loading exists. Current runner deliberately supports only opted-in disposable GitHub CI: it rejects local execution **before connecting**, ignores `PG*` and `DATABASE_URL`, and then verifies actual database, current identity, non-superuser flags and PostgreSQL 17. This is an accident-prevention guard, not a security sandbox against someone editing code or spoofing environment values.

Safe offline Windows checks from repository root (Node 22 / npm 10):

```powershell
npm.cmd ci
npm.cmd run lint
npm.cmd run typecheck
npm.cmd test
npm.cmd run build
```

`npm test` runs database runner/static/mock tests, **not integration SQL**. Never export CI opt-in variables on this Windows host. `test:integration` is explicit and fails closed without CI configuration. Local DB migrations/privilege tests are NOT RUN / NOT AUTHORIZED, not PASS. Docker/WSL installation is neither needed nor authorized.

## Migration ownership and behavior

One ordered baseline, eight tables; history bootstrapped transactionally in dedicated `skillbot_s0`. Existing pinned `pg@8.16.3`; no ORM/runner dependency. `up` starts empty, no fixture seed. Down drops only enumerated migration-owned objects in reverse dependency order, without cascading. It destroys S0 data and is for disposable CI only. Unknown dependencies or unexpected namespace objects stop and roll back instead of being deleted. Populated database evolution needs a new separately reviewed plan.

Same-connection transaction advisory lock precedes schema/history reads. Version+up/down checksums (LF-normalized) and stored semantic catalogue snapshot detect unexpected columns, types, functions, triggers, constraint/index definitions or enablement/ACL changes. Collision/checksum/drift failures never auto-repair. Snapshot baseline is captured when applying the trusted migration; it is **not tamper-proof** against a malicious schema owner rewriting both history and objects. Owner-consistent FKs and immutable records do not implement authorization or current-selection/consent validation. Worker/operation/lease-token fencing remains S0-F.

Future local release would require exact Founder permission and sanitized effective migration privilege/ownership preflight. No runtime broad grants, SUPERUSER, CREATEDB or CREATEROLE. The CI service administrator prepares a distinct fresh DB and `s0_migrator` with only CONNECT/CREATE on that disposable DB, USAGE on public, SELECT on an unrelated admin-owned sentinel, and no CREATE on public. Migration runner connects solely as that restricted identity. No migration identity is configured for local runtime.

## Disposable CI proof

[CI workflow](../../.github/workflows/ci.yml) provisions `postgres:17`. Unit/build checks remain; integration proves up → constraint/data round-trip → down → up; both A/B records share one immutable target fixture; cross-owner FKs, immutable scopes, bad revisions/synthetic flags, fixed lease-start/nullability, write-once marker, unverified evidence, independent-transaction uniqueness, actual advisory-lock contention, checksum/drift/collision refusal and transactional failure rollback. Admin-owned unrelated sentinel survives.

Within that ephemeral job only:

```text
npm run test:integration --workspace @skillbot/database
npm run migrate --workspace @skillbot/database -- status
```

Commands require `CI=true`, `GITHUB_ACTIONS=true`, `S0_DB_EXECUTION=DISPOSABLE_CI` and all `S0_PG*` explicitly set for `127.0.0.1`, `skillbot_s0_ci`, `s0_migrator`. Credentials are fixture-only job values, never local credentials. Unknown SQL errors are not echoed by CLI; test assertions use synthetic fixtures only.

Artifacts: exact PostgreSQL catalogue snapshot, sanitized effective privilege flags and TAP test output uploaded by CI under `s0b-postgres17-<SHA>`. GitHub artifact retention is CI tooling retention, not a production data-retention decision or Dropbox substitute. Product Lead must preserve substantial evidence in existing `/SkillBot/work/task-15/` through the connected Dropbox integration; Harness has no connector and makes no upload claim.
