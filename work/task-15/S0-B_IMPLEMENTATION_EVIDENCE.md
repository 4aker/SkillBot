# TASK-00015 — S0-B implementation evidence (review pending)

## Authority / scope

Source main: `ec97285d74c0cafc09b2b6ac8a95ee956f789190`, TASK README §23. Accepted matrix: `c9582b5f23953cfcd988a20706f04f274ed7062e`, Engineering Lead [MATRIX TECHNICAL PASS #5722090949](https://github.com/4aker/SkillBot/pull/6#pullrequestreview-5722090949). Same branch/PR #6. Main was reconciled **into the feature branch**, never merged feature work to main. Model `gpt-6.1-sol` / High is Founder UI provenance as §23; no silent reassignment or subagents.

Read current §23 from GitHub by exact SHA, full brief and accepted matrix, root AGENTS, model policy and full Document Workflow Protocol. Product/decision/role sources were read in this session's preceding matrix work (receipt in matrix); no new contradictory decisions assumed. Proposal-era implementation HOLD notes in matrix/brief/AGENTS are superseded only by §23. Persistent local DB mutation HOLD remains.

## Delivered B1–B3

- [SQL up](../../packages/database/migrations/001_s0.up.sql) / [down](../../packages/database/migrations/001_s0.down.sql): eight domain tables, no seed rows; owner-consistent composite FKs, scoped idempotency unique, finite timestamps, synthetic-only records, immutability triggers, corrected lease anchor/nullability and unverified evidence.
- [Migration runner](../../packages/database/src/runner.mjs): one baseline/version/checksum, same-connection transaction lock, collision/drift checks with semantic catalogue snapshot, transaction rollback and explicit reverse teardown without cascading. `pg@8.16.3` exact. Only explicit disposable GitHub CI supported, no `.env`, local PG defaults or automatic startup DDL; verifies actual restricted identity/database/version after connecting.
- [Contracts](../../packages/contracts/src/schemas.ts): strict Zod `4.6.7` (registry verified and exact-pinned), inferred TS, [JSON Schema snapshot](../../packages/contracts/snapshots/api-v1.json) with runtime refinement caveats and [synthetic examples](../../packages/contracts/snapshots/examples-v1.json). Both A/B, selection, scope, consent/attempt submission, status/evidence pages, errors/params/headers. Existing health exports/body untouched. No endpoints/behavior.
- [Offline contracts tests](../../packages/contracts/test/contracts.test.mjs), [runner tests](../../packages/database/test/runner.test.mjs), [PostgreSQL tests](../../packages/database/test/postgres.test.mjs), [CI](../../.github/workflows/ci.yml), [Windows safety runbook](../../packages/database/README.md) and [contract/versioning notes](../../packages/contracts/README.md).

## Observed local checks (Windows, no DB connection)

Node `v22.22.3`, npm `10.9.8`.

| Exact command | Observed result |
| --- | --- |
| `npm.cmd view zod version` | `4.6.7`; pinned, not a guessed version. |
| `npm.cmd install --save-exact zod@4.6.7 --workspace @skillbot/contracts --ignore-scripts` and lock reconciliation | Success; lock diff confined to Zod and database workspace/pinned pg. No runtime framework upgrade. |
| `npm.cmd ci --ignore-scripts` | Success; 380 packages. Audit warnings below; ignores package install scripts locally. CI runs canonical `npm ci`. |
| `npm.cmd run lint` | PASS. |
| `npm.cmd run typecheck` | PASS API/Web/contracts after diagnosed strict-index fix. |
| `npm.cmd test` | PASS initial full run: API 4 + Web 4 + contracts 27 + runner 3 = **38 offline tests**. After adding fingerprint golden-vector specification, contracts rerun **28/28**, runner **3/3**, lint PASS (39 total offline tests when combined with unchanged API/Web). DB integration not included or falsely skipped-as-pass. |
| `npm.cmd run build` | PASS contracts/API/Web. |
| `git diff --check` | PASS before initial implementation commit. |

Diagnosed corrections during development: initial SQL static-test regex matched `granted_at` as GRANT; restricted it to word boundaries. Web's stricter `noUncheckedIndexedAccess` exposed evidence-order predecessor typing; replaced repeated unchecked indexing with a checked local reference. Both reruns passed. No migration execution used to diagnose these local failures.

## Disposable PostgreSQL CI evidence

Initial implementation candidate `6a74d6175d38bf91ad0e84081fda0f690d054de7` published to trigger actual GitHub CI; [initial push run](https://github.com/4aker/SkillBot/actions/runs/41187994332) / [initial PR run](https://github.com/4aker/SkillBot/actions/runs/41187998202). Both initial runs completed **success**: npm ci/lint/typecheck/unit/build, restricted PostgreSQL migration integration, artifact upload and existing API real-DB health smoke all passed. Final candidate adds stable guest identity guard, stronger owner/namespace drift snapshot, one fingerprint golden-vector shape test and explicit SQL negative cases; its exact check outcome and artifact links are recorded in PR handoff after collection. Earlier SHA green is not claimed as proof of a later SHA.

CI prepares fresh `skillbot_s0_ci` with non-superuser/non-CREATEDB/non-CREATEROLE `s0_migrator`. Admin sets only disposable DB CONNECT/CREATE, public USAGE and SELECT on unrelated admin-owned sentinel, no public CREATE. Actual migration SQL/constraint/rollback runs use the restricted identity, not service superuser.

Suite covers up/constraints/data round-trip/down/up, empty baseline/reseed, shared static target, cross-owner FKs and bad references, immutable scopes/marker/evidence, unknown state/verified-claim rejection, lease-start anchor (updated time past expiry accepted), true independent concurrent insert contention with one commit, separate-owner uniqueness, changed-fingerprint key conflict, checksum/version/drift/collision failure, injected transactional DDL failure rollback and migration lock contention. Sentinel table/data must survive. CI uploads TAP, full semantic PostgreSQL schema snapshot and sanitized effective privilege flags tied to SHA. Tests do not prove runtime session authorization, consent-current-selection, endpoint idempotent response, 20-request handler behavior, worker/fencing or external exactly-once.

## Limits / risk / retention

- **No local DB connections or DDL/roles/grants/data mutations performed.** Local PostgreSQL migration/privilege validation NOT AUTHORIZED / NOT RUN. Runner intentionally has no persistent/local execution mode in this release; any later support needs separately authorized reviewed work and exact Founder DDL permission.
- No S0-C–H, live URLs/ZIP, vendor writes, account operations, services/OS installs, deployment or merge. Proposed DTO routes are not handlers. Guest ownership FK consistency is not server authorization.
- `npm audit` reports **16 vulnerabilities: 12 moderate, 2 high, 2 critical** in the resolved inherited dependency tree. `npm.cmd audit --omit=dev` exits 1 with **2 high** reports for `multer` / `@nestjs/platform-express` chain (GHSA-q7qp-rjg7-q26m); suggested forced fix upgrades NestJS major. Existing framework/dependency versions were not changed by this lock diff; no `audit fix --force` or unapproved major upgrade performed. Engineering Lead must triage before acceptance/release; passing tests do not waive this security issue. No upload endpoint introduced.
- Structural history snapshot detects accidental drift, not a malicious owner editing both history and objects. Down is destructive to S0 data, safe only within disposable tests; no lossless populated-DB rollback promise. Zod refinements not fully expressible in JSON Schema are separately documented/tested.
- **Dropbox connector unavailable.** This substantive evidence is retained in GitHub pending Product Lead transfer/verification into existing `/SkillBot/work/task-15/`. GitHub artifacts have tooling expiry and are not a permanent Dropbox substitute; no upload or storage verification claimed. Product Lead must resolve retention before final acceptance.

Status: **implementation submitted for independent Engineering Lead review**, not technical/product acceptance; no `done` or next-stage authority inferred.
