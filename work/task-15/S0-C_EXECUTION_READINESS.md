# TASK-00015 — S0-C C0 Engineering Security Readiness

**Status:** C0 ENGINEERING PROPOSAL — PRODUCT LEAD REVIEW REQUIRED; **C1–C3 CODE HOLD / LOCAL PERSISTENT DDL HOLD / NO MERGE**  
**Prepared:** 2026-11-05 (Europe/Chisinau) · **Owner:** Engineering Lead · **Existing Task:** TASK-00015  
**Base:** GitHub `4aker/SkillBot` `main` commit `461c40326e0fdec76f0cc163baee76c3a46fce9b`. This document is an engineering planning artifact, not an authorization, executed audit, DB preflight or security exception.  
**Authority:** `work/task-15/README.md` §§10, 24, 27–28; reconciled `S0-C_IMPLEMENTATION_BRIEF.md`; integrated `S0-C_SECURITY_THREAT_MATRIX.md`; S0-B accepted SQL/contracts; `DOCUMENT_WORKFLOW_PROTOCOL.md`. Existing Working Space: `/SkillBot/work/task-15/`.

## 1. Source receipt, observed versus not executed

Read current `main`:
- Task README §28 (readme blob `d36d0cc7`); C brief blob `7b9fde3a`; accepted threat matrix blob `d2f35a94`.
- `package-lock.json`, root `package.json`, existing CI workflow; `packages/database/migrations/001_s0.up.sql` + `001_s0.down.sql`; `packages/database/src/runner.mjs`; S0-B Zod contracts and document workflow protocol.
- Rechecked public upstream advisories for Tinypool, Vitest mocker and minimatch on 2026-11-05; external advisory status is distinguished below from lockfile-derived facts.

**Observed in repo:** scoped Multer 2.5.0 override retained under NestJS 11.2.8; Vitest 3.2.7, Tinypool 1.1.1, @vitest/mocker 3.2.7, ESLint 9.39.5, TypeScript-ESLint 8.72.1, minimatch 3.1.5 and nested 10.2.6. Current CI has `contents: read`, a disposable PostgreSQL17 service/database, full audit recorded and production audit as exit-zero gate.

**Not executed in C0:** `npm ci`, `npm audit`, tests, database connections/queries, local role or schema checks, migrations, local OS commands, or live security assessment. Therefore historical full audit **14 (2 critical, 12 moderate)** and production audit **0** are the **last evidenced S0-B counts**, not a new 2026-11-05 npm-audit measurement. A fresh audit over the exact implementation-start lockfile is an outstanding Product Lead gate. GitHub advisory comparisons do not substitute for it.

## 2. Dependency security: C0 decision-ready findings

| Locked dependency and provenance | 2026-11-05 risk assessment | Remediation / stop rule |
| --- | --- | --- |
| API NestJS platform-express 11.2.8 → scoped Multer 2.5.0 | Previously identified production Multer high path was remediated; no C0 package change. Existing endpoint surface is health-only, C implementation will add session endpoints without multipart upload. | Preserve scoped override; require fresh `npm audit --omit=dev` **exit 0** on C code SHA, route inventory proving no upload parser. Do not assume unchanged after dependency resolution. |
| Vitest 3.2.7 → Tinypool 1.1.1 | Upstream **GHSA-5gmw-xhrv-c9v3** (worker options inherited from polluted prototype) and **GHSA-85c8-ppgw-ccpr** (per-`run()` options filename fallback) remain relevant to test execution. Patches are Tinypool 2.1.1 and 2.1.2 respectively; **1.x is still locked**. These require a prototype pollution precondition, but absence of a presently observed attack path is not clearance. | **High-priority pre-code remediation choice:** controlled Vitest/test runner major upgrade with compatibility tests, or Product Lead's narrowly bounded local synthetic-test exception; **never** override Tinypool 1.x → 2.x under Vitest3 without testing compatibility, and never execute untrusted test/config/PR code with credentials. |
| Vitest 3.2.7 → @vitest/mocker 3.2.7 | **GHSA-82fw-gwwq-j7x9** path traversal via publicly exposed mocker plugin/WS and **GHSA-qxg6-89mg-rqv8** manual mock injection. First combined 4.x fix is 4.1.12; older 3.x not patched. | Avoid browser/API mock server, publicly reachable Vite/mocker WebSocket or third-party interceptorPlugin. Pin all test/Vite listeners to loopback; no public dev server. Major migration needs a separate compatible review. |
| ESLint 9.39.5 / TypeScript-ESLint 8.72.1 → minimatch nested 10.2.6 and separate 3.1.5 | **GHSA-g3hv-75wg-m249** official advisory *updated Nov 4*: affected `>=7.0.0 <11.0.1`, fixed 11.0.1. It supports exposure assessment for **10.2.6**; **3.1.5 is NOT in this current official affected range**. This corrects the overbroad interpretation in the older triage; npm audit counts may change. Attack requires attacker-controlled costly glob patterns. | Trusted static lint patterns only; don't feed user/client strings to glob/lint/config. Re-run full audit with current advisory feed before counting incidents. No unsafe forced minimatch11 cross-major consumer override. |

**Advisory references (public, read-only):** [Tinypool options](https://github.com/advisories/GHSA-5gmw-xhrv-c9v3), [Tinypool run()](https://github.com/advisories/GHSA-85c8-ppgw-ccpr), [Vitest redirect mock](https://github.com/advisories/GHSA-82fw-gwwq-j7x9), [Vitest manual injection](https://github.com/advisories/GHSA-qxg6-89mg-rqv8), [minimatch](https://github.com/advisories/GHSA-g3hv-75wg-m249). Advisory descriptions, affected ranges and current lock versions are independently inspected; exact fresh npm audit report is pending.

**Proposed audited check (future authorized isolated environment, NOT run):**

```powershell
git rev-parse HEAD
npm.cmd ci --ignore-scripts
npm.cmd audit --json > test-results/s0c-audit-full.json
npm.cmd audit --omit=dev --json > test-results/s0c-audit-production.json
npm.cmd ls vitest tinypool @vitest/mocker eslint minimatch typescript-eslint @nestjs/platform-express multer --all
```

Audit JSON/exit codes, SHA and `npm ls` paths must be recorded together; nonzero full audit cannot be misreported as PASS. `--ignore-scripts` is a reduction of installation-script exposure, not immunity to malicious test execution. CI `npm ci` scripts and build/test execution need their own trust review. No secrets in raw shell history, artifact names, audit output or tool logs.

**Proposed decision A (preferred):** Product Lead authorizes a separately scoped toolchain remediation/compatibility matrix and exact model assignment **before** security-sensitive C tests if same-range fixes absent. Compare current supported Vitest major, mocker/Tinypool paths, and all 42 baseline tests/CI under exact lockfile; no automatic major upgrades. This is not authorized by C0.

**Decision B (temporary alternative):** Product Lead may explicitly accept **synthetic-ephemeral-only** localhost and disposable CI execution (no persistent DB, user secrets, untrusted scripts/PRs, or exposed test/browser/mocker servers), with named owner, start/end timestamp, re-audit cadence and stop conditions. S0-B's existing exception ends **2026-11-07 23:59 Europe/Chisinau**, not automatically extended. Product Lead must explicitly approve any new window; if none is granted, STOP at expiry. No real credentials in test workers, no fork PR arbitrary code, and `contents: read` minimum GitHub token permissions. Any network exposure, upstream risk change or secret-bearing pipeline forces immediate re-triage.

**C0 security verdict:** `SECURITY RISK IDENTIFIED / FRESH AUDIT AND PRODUCT LEAD DISPOSITION REQUIRED`. The existence of high/critical test-tool findings is not by itself proof that the localhost C1–C3 design is exploitable, but cannot be waived by green QA.

## 3. PostgreSQL: exact READ-ONLY preflight proposal (not executed)

**Target, not permission:** existing native PostgreSQL 17 on **127.0.0.1:5432**, database **`skillbot_s0_dev`**, application login **`skillbot_s0_app`**. S0-B baseline `001_s0.up.sql` has only been run in isolated CI, according to TASK §28. The local object's actual state and available migration role are **unknown until separately authorized read-only preflight**. Do not assume a role named `skillbot_s0_migrator` exists or owns anything.

Only after explicit Founder permission to *connect for read-only diagnostics*, run `psql` with explicitly selected host/port/database/role, `-X` and `ON_ERROR_STOP=1`, private password prompt, never `postgres` superuser for app. Proposed shell invocation below is **future plan, not execution**:

```powershell
# NOT RUN — Founder must approve connection and exact diagnostic scope first.
psql.exe -X -h 127.0.0.1 -p 5432 -U skillbot_s0_app -d skillbot_s0_dev -v ON_ERROR_STOP=1 -f .\s0c-readonly-preflight.sql
```

Proposed content of `s0c-readonly-preflight.sql` (no file was created; SQL is SELECT/SHOW only):

```sql
BEGIN READ ONLY;
SELECT current_database() AS db, current_user AS identity,
       inet_server_addr() AS server_ip, inet_server_port() AS port,
       current_setting('server_version_num')::integer AS version;
SELECT rolname, rolsuper, rolcreatedb, rolcreaterole, rolcanlogin
FROM pg_catalog.pg_roles
WHERE rolname IN ('skillbot_s0_app','skillbot_s0_migrator');
SELECT datname, pg_get_userbyid(datdba) AS db_owner,
       has_database_privilege('skillbot_s0_app',oid,'CONNECT') AS app_connect,
       has_database_privilege('skillbot_s0_app',oid,'CREATE') AS app_db_create
FROM pg_catalog.pg_database WHERE datname='skillbot_s0_dev';
SELECT nspname, pg_get_userbyid(nspowner) AS schema_owner,
       has_schema_privilege('skillbot_s0_app',oid,'USAGE') AS app_schema_usage,
       has_schema_privilege('skillbot_s0_app',oid,'CREATE') AS app_schema_create
FROM pg_catalog.pg_namespace WHERE nspname IN ('skillbot_s0','public');
SELECT n.nspname,c.relname,c.relkind,pg_get_userbyid(c.relowner) AS owner,
       has_table_privilege('skillbot_s0_app',c.oid,'SELECT') AS app_select,
       has_table_privilege('skillbot_s0_app',c.oid,'INSERT') AS app_insert,
       has_table_privilege('skillbot_s0_app',c.oid,'UPDATE') AS app_update,
       has_table_privilege('skillbot_s0_app',c.oid,'DELETE') AS app_delete
FROM pg_catalog.pg_class c JOIN pg_catalog.pg_namespace n ON n.oid=c.relnamespace
WHERE n.nspname IN ('skillbot_s0','public') AND c.relkind IN ('r','p','v','m','S')
ORDER BY n.nspname,c.relname;
SELECT n.nspname,p.proname,pg_get_userbyid(p.proowner) AS function_owner
FROM pg_catalog.pg_proc p JOIN pg_catalog.pg_namespace n ON n.oid=p.pronamespace
WHERE n.nspname='skillbot_s0' ORDER BY p.proname;
SELECT n.nspname,t.tgname,c.relname AS table_name
FROM pg_catalog.pg_trigger t JOIN pg_catalog.pg_class c ON c.oid=t.tgrelid
JOIN pg_catalog.pg_namespace n ON n.oid=c.relnamespace
WHERE n.nspname='skillbot_s0' AND NOT t.tgisinternal;
COMMIT;
```

**Stop conditions:** unexpected database/server, PostgreSQL major not 17, pre-existing `skillbot_s0` objects/history (until full ownership/checksum/drift reconciliation), unknown identity/extra privileges, inaccessible catalog, or any grant/collision uncertainty. Do not query secret values or dump session tokens. Only inspect ACLs and metadata; `SELECT` from application tables is not required. Additional role/membership/default privileges and external schema dependencies must be inventoried before approving any grant or ownership change. This proposal does **not** itself authorize the read-only connection.

## 4. PostgreSQL: exact forward-only migration and least-privilege change proposal (NOT executed)

**Required objects:** unchanged committed `001_s0.up.sql` creates eight domain tables: `guest_sessions`, `selected_skill_refs`, `target_selections`, `journeys`, `consent_receipts`, `attempts`, `outbox_events`, `evidence_records`; associated indexes, `reject_mutation()` and `guard_columns()` trigger functions and guards. Existing runner also creates `skillbot_s0` schema and `migration_history` (version primary key, checksum, applied timestamp and semantic `schema_snapshot jsonb`). Baseline contains **no fixture rows**. Source SQL blobs and checksums must be re-read, compared and recorded on execution-day exact SHA; never edit baseline bytes after approval.

**Proposed role separation (Founder may approve/change exact names):**
- Dedicated **`skillbot_s0_migrator`**: non-superuser, no CREATEDB/CREATEROLE; owns the `skillbot_s0` schema, history and migration-created objects. Only `CONNECT` and temporarily `CREATE` on existing `skillbot_s0_dev` needed to create schema. If not already present, **CREATE ROLE is an additional authorization** with secure interactive credential provisioning, not a silent prerequisite.
- Existing **`skillbot_s0_app`**: runtime role, no DDL/ownership/grant option, no role escalation; `CONNECT` database, `USAGE` schema, and only `SELECT, INSERT, UPDATE` on `skillbot_s0.guest_sessions` for C. No `DELETE`, `TRUNCATE`, `TRIGGER`, `CREATE`, other domain-table grants or D–G privileges.
- Separate ephemeral CI fixture administrator/migrator/app/test identity, with restricted DB and token/CSRF data. CI administrative setup must not migrate into native local permissions.

**Exact proposed grant statements for approval, not execution:**

```sql
-- NOT RUN: administrator/DB owner must approve/grant these against the exact existing DB and roles.
GRANT CONNECT, CREATE ON DATABASE skillbot_s0_dev TO skillbot_s0_migrator;
-- After approved forward migration and schema ownership by migrator:
GRANT USAGE ON SCHEMA skillbot_s0 TO skillbot_s0_app;
GRANT SELECT, INSERT, UPDATE ON TABLE skillbot_s0.guest_sessions TO skillbot_s0_app;
-- CONNECT may already exist; explicit Founder-approved grant only if needed:
GRANT CONNECT ON DATABASE skillbot_s0_dev TO skillbot_s0_app;
-- Explicit post-migration grant review: when approved, remove the migrator's
-- temporary DB-wide CREATE capability, preserving schema ownership for future
-- separately authorized migrations.
REVOKE CREATE ON DATABASE skillbot_s0_dev FROM skillbot_s0_migrator;
```

If migration role absent, separate exact optional proposal is `CREATE ROLE skillbot_s0_migrator LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION` **with separately provisioned strong secret and reviewed owner authority**; do not create it without Founder agreement. Check inherited `PUBLIC`, role memberships, default privileges, existing `public` schema CREATE/USAGE and pre-existing app role privilege leakage before claiming least privilege. `REVOKE` statements (including any from PUBLIC/app or default grants) may affect other uses and require individualized review/approval; no speculative blanket revocation. A SQL `GRANT` doesn't prove there are no other inherited permissions.

**Forward-only application contract:** Existing `runner.mjs` only allows `S0_DB_EXECUTION=DISPOSABLE_CI`, `CI=true`, `GITHUB_ACTIONS=true` and a specific `skillbot_s0_ci` target. **Never spoof these flags or call `down` against native local DB.** A *separately reviewed and approved* local forward-only adapter must use explicit `127.0.0.1:5432`, `skillbot_s0_dev`, exact verified migrator, hard denylist of `down`/reset/force; same-connection transaction-scoped advisory lock, `search_path=pg_catalog`, lock/statement timeouts, version+checksum+semantic snapshot, collision/role/ownership preflight, fail-closed rollback on any mismatch. Apply the unmodified `001_s0.up.sql` and exactly equivalent history bootstrap **in one transaction**, never ad-hoc `psql -f` of the baseline alone (would omit history/checksum). No automatic migration at API startup. Before execution, capture exact proposed SQL, schema inventory, role/privilege diff, and separate Founder signed-off operation list.

**Failure/rollback:** For an uncommitted migration failure, `ROLLBACK` its transaction only; capture sanitized failure and leave prior objects unchanged. **After commit**, do not use destructive S0-B `001_s0.down.sql` to “undo” populated development DB; stop, retain created objects and request a separate migration/evolution/restore plan. Separate approval for grant/role reversal and impacted consumers is required. `REVOKE CREATE` above is a proposed privilege reduction, not unconditional routine execution.

**Founder decision request (still pending):** approve/decline (a) read-only preflight connection, (b) named migrator role existence/possible creation, (c) explicit CONNECT/CREATE/USAGE/table grants and any revocations, (d) applying exact baseline/history bootstrap to `skillbot_s0_dev` with forward-only adapter, and (e) local runtime session data insert/rotate/revoke smoke with synthetic data after schema is present. Each is separate; C0 approval alone grants none.

## 5. Implementation segmentation and independent review checkpoints

| Stage | Bounded deliverable after future authorization | Independent gate / required tests |
| --- | --- | --- |
| **C0 (now)** | This readiness assessment, dependency+exception decision package, read-only/forward-only DB plan | Product Lead reviews; Architect consulted only on material change to accepted trust boundaries. **No S0-C code or local DB action.** |
| **C1 — Sessions** | Nest session repository/service; 256-bit CSPRNG token, canonical 43-char base64url cookie, SHA-256 digest-only DB, immutable absolute TTL (local test 60–3600s), active check, atomic rotate/revoke and cookie profiles | Engineering Lead code review + targeted Architect auth-boundary review; tests session create/current/rotate/revoke/expiry, duplicate cookies, malformed/oversize, no raw bearer/digest leaks, old token invalid, concurrent two-rotate and rotate/revoke both lock orders, no expiry extension, no resurrected session. |
| **C2 — Authorization** | Default-deny owner principal guard, exact loopback Origin and Host/forwarded-header policy, session-token-keyed length-delimited HMAC CSRF, strict header decoding and constant-time compare, server-predicated direct/indirect ownership, no-store | Independent Engineering Lead + Solution Architect trust review; T01–T10 negatives, 2 guests, foreign/unknown identical 404, invalid session 401, CSRF 403, copied ID/parent/cursor, no unscoped fallback, test-only probes absent from production. Disposable test role policy proof **does not prove future D–G app grants/route wiring**. |
| **C3 — Endpoints & Web boundary** | Versioned create/current/rotate/DELETE routes; C-specific additive Zod schemas/errors, fixed `http://127.0.0.1:5173` → `127.0.0.1:3000` proxy, only selected loopback cookie profile, no cross-origin credentialed CORS | Engineering Lead + targeted Architect; HTTP 201/200/204/401/403/409/413/415/429/503; delayed stale current401 after rotate/create emits **no Set-Cookie**, stale lifecycle losers no cookie mutation; successful DELETE clears only after commit; no-cookie DELETE 204 no Set-Cookie; bootstrap at 10/60s+1000 lifetime, at-most-4 in-flight, <=250ms lock wait, bounded retries, no data on rejected requests. Existing health /api/v1 and S0-B Zod snapshots remain compatible. |

**Integrated C acceptance, after authorized code:** no production fixture/consent/attempt/evidence/outbox endpoints, no account merge or bearer handoff. Disposable CI PostgreSQL17 uses least-privilege **runtime app role for session operations** and separate explicitly isolated test-only identity for ownership probes; no permanent route grants inferred. `npm ci`, lint, typecheck, 42 historical baseline tests plus newly added tests, build, production audit, DB tests and exact-SHA CI are verified; prior SHA green does not count. Redaction/no-store and browser/proxy Set-Cookie flow tested with synthetic values; tests cannot contain real private credentials. Any local smoke marked `NOT AUTHORIZED / NOT RUN` until separate DB approval.

**Review choreography:** C0 Product Lead security disposition → Founder bounded C1–C3 coding permission/model confirmation → checkpoint C1 → C2 security/Architect sign-off → C3 route/contract review → full exact-head QA/security gate → Product Lead acceptance → separate Founder integration approval. Do not switch to cheap models for auth/CSRF, do not implement S0-D–H. §28 planned Harness model: Codex subscription `gpt-6.1-sol` High for C1–C3, actual live profile verified on dispatch, no silent fallback.

## 6. Blocking risks / Product Lead decisions

| ID | Blocker and decision owner | Clearance evidence |
| --- | --- | --- |
| **R1 — security/toolchain** | Unresolved Tinypool critical worker vectors + mocker/minimatch dev-tool exposure. **Product Lead** must choose compatible toolchain remediation or grant a dated, tightly scoped synthetic-only exception; 2026-11-07 23:59 expiry is STOP. | Exact current `npm audit`/production audit + dependency tree and exposure matrix at C implementation SHA; explicit written disposition and stop triggers. |
| **R2 — auth exposure** | C1–C3 would add live cookie-based authentication; existing S0-B exception does **not** permit public/LAN exposure, real secrets, secret-bearing/untrusted PR CI or developer host compromise assumptions. **Product Lead + targeted Architect**. | Confirm loopback-only synthetic disposable tests, isolated CI role and no real secrets/upload/public mocker; Architect consult if trust model changes. |
| **R3 — local schema absent/unverified** | Local `skillbot_s0_dev` baseline not proven installed; no read-only connection or SQL authorized in C0. **Founder** must authorize preflight and distinct exact DDL/grants. | Sanitized preflight objects/privileges and approved forward-only migration/grants plan; no CI-flag bypass. |
| **R4 — privileged roles** | Unknown existing migrator identity/owner, possible inherited app/table privileges, unknown role collision and schema ownership. **Founder** decides if role creation/grants/revocations allowed. | Exact role/ACL proof and least-privilege effective privilege negative tests; no broad SQL role grants by assumption. |
| **R5 — code dispatch/independent reviews** | §28 approves C0 document only. **Product Lead/Founder** must authorize C1–C3 and exact model; Engineering Lead and Architect independently review security-sensitive checkpoints. | Recorded approvals and verified Harness provider/model/reasoning; exact SHA and tests; no merge from readiness alone. |
| **R6 — evidence retention** | Existing Working Space is `/SkillBot/work/task-15/`; GitHub document publication is not proof that substantial supporting audit/diagnostics exist in Dropbox. **Product Lead** validates if substantive additional reports/artifacts are generated. | Verified Dropbox evidence paths/files; no invented upload or deletion. |

**Disposition requested:** `C0 READINESS DOCUMENT READY FOR PRODUCT LEAD REVIEW / SECURITY DECISION HOLD / LOCAL DDL HOLD / C1–C3 IMPLEMENTATION HOLD`. Nothing in this document executes any command, approves a security exception, changes the database, starts Harness or authorizes a merge.
