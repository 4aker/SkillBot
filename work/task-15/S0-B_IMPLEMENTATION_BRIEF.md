# TASK-00015 — S0-B Engineering Brief: API Contracts and PostgreSQL Migrations

**Status:** ENGINEERING PROPOSAL — review and Product Lead model assignment required; **NO S0-B CODING AUTHORIZED**.
**Owner:** Engineering Lead. **Executor (after dispatch):** local Harness, selected by Product Lead and manually started by Founder.
**Authority:** TASK-00015 README §§1–5, 10–11, 19–20; DEC-019; frozen BASE v1.0.0; root AGENTS.md and DOCUMENT_WORKFLOW_PROTOCOL.md. S0-A merged as `6aaafd5365b177de185dee9c1a5a5065af86598d`.
**Environment:** existing npm/TypeScript monorepo, NestJS API, Vite Web, native Windows PostgreSQL 17 on localhost, existing DB `skillbot_s0_dev`, app login `skillbot_s0_app`. Local Docker/WSL not required.

## Objective and hard boundary

Deliver the **smallest versioned, runtime-validated API contract foundation and reversible PostgreSQL schema** needed by later S0-C…H. No actual guest sessions, ownership enforcement, fixture discovery, consent authorization, operation execution, status transitions or worker logic in S0-B. Define structures and compile/test them; behavior only in its separately approved slice. Keep one authoritative NestJS API usable by future Web/Desktop/Telegram. No real vendor calls, ZIP or URL fetching, external account actions or production environments.

## Proposed bounded implementation units (Product Lead to route models independently)

**B1 — data dictionary and migrations (higher DB-integrity risk).** Before writing code, produce an explicit table/column/constraint matrix linked to TASK-00015 §10; have Engineering Lead review it. Then implement ordered **forward and reverse SQL migrations** using one locally supported, pinned migration runner (prefer direct SQL with a minimal npm script or lightweight migration library; no ORM/entity runtime needed for this slice). Use a migration-history table and stop on unexpected schema drift/collisions. Prefer transaction-wrapped DDL and advisory migration lock; any non-transactional operations need explanation. No destructive edits to existing unrelated objects.

**Candidate minimal persisted records** (names provisional, not approved schema):
- `guest_sessions`: opaque session ID, **token digest only** (never plaintext), expiry, revocation and timestamps. Cookie issuance and expiry logic belong to S0-C.
- `journeys`: owner reference to guest session, entry path A/B, nullable selected-skill/target references and timestamps; ownership checks belong to S0-C.
- `selected_skill_refs`: **synthetic-only** stable fixture identifier, immutable revision and `fixture=true`; record provenance without fetching sources.
- `target_selections`: inert test target product/surface/method selection as data, **no compatibility or entitlement claim**.
- `consent_receipts`: guest owner, chosen Skill version, target, method, `actor=MOCK`, action, granted/expiry times, policy-version snapshot; scope enforcement belongs to S0-E.
- `attempts`: journey/owner/consent references, action, immutable request fingerprint, idempotency key and durable created time; one unique scoped (owner,action,key) constraint; status semantics implemented later.
- `outbox_events`: attempt relation, event type, delivery/lease metadata and timestamps for future atomic creation/worker; actual workers belong to S0-F.
- `evidence_records`: attempt relation, event timestamps, source/claim classification including `UNVERIFIED` / `OUTCOME_UNKNOWN` distinctions; no verified outcome without future independent evidence.

**Minimize:** avoid generic user/tenant/account systems, vendor credentials, repository/source-catalog tables, production retention/TTL constants, premature enumeration of vendor platforms, over-normalized taxonomy, and indexes not required by known access paths. Fields and table count must be justified by S0 C–H needs. **Schema design is a proposal to be checked against §10, not permission to insert/create these objects yet.**

**B2 — versioned transport contracts (higher breaking-change risk).** Extend `packages/contracts` from the existing health type with runtime parsing/validation (choose one modest TS validation library, e.g. Zod, and pin version). Specify JSON-safe DTO shapes and response/error conventions for the **synthetic** journey intents A/B, selected Skill reference, target selection, scoped consent submission, mock attempt submission and status/evidence reads. Contracts must distinguish:
- immutable `SelectedSkillRef` `{fixture:true, id, revision}`; known-skill URL is **inert input** in S0, never fetched;
- **operation state** distinct from **evidence qualification**, no implicit `INSTALLED`/verified vendor outcome;
- same-key/same-payload reuse versus same-key/changed-fingerprint `409` in future S0-F;
- server-side guest ownership as future authorization boundary, not client-supplied permission;
- `/api/v1` compatibility, explicit validation errors, no sensitive internal identifiers in public error responses.

Implement **contract shape validators and examples/tests only**. Do not implement endpoints beyond existing health, fake successful flows or persisted guest operations. Avoid treating TS-only interfaces as runtime validation. If a concrete enumeration would freeze undecided platform/retention policy, use a narrow synthetic fixture discriminant with documented future extension point rather than invent policy.

**B3 — verification and docs (routine under high-risk review).** Generate documented schema/contract snapshots and Windows runbook; CI exercises migration **up → constraints/round-trip → down → up** on disposable GitHub Actions PostgreSQL 17 database. Keep the existing S0-A quality pipeline green. For local checks, prefer a dedicated **new test database** only under explicit Founder approval; never run a destructive down migration against existing `skillbot_s0_dev` or drop/overwrite app data. If a new DB creation is not approved, perform migration round-trip in CI and mark local mutation testing as not authorized, not PASS.

## Data integrity and security acceptance

- Explicit PK/FK, appropriate `NOT NULL`/unique constraints, timestamp semantics, immutable selection/version snapshot, indexes tied to known reads. No plaintext session token, credential or third-party account data.
- Enforce scoped idempotency uniqueness at DB level; tests demonstrate two writes with same (owner,action,key) cannot produce two logical attempts (including concurrent transactions). **Do not assert complete operation semantics or external exactly-once** until S0-F.
- Consent scope keys immutable enough that future S0-E can reject selection changes; **do not implement grant checks** in B.
- Verify rollback removes **only objects created by this S0-B migration** and preserves unrelated existing tables; document non-reversible cases or stop rather than drop data.
- Validate runtime JSON contracts with positive/negative fixtures (bad synthetic flag, invalid scope, wrong revision, omitted fields, unknown status/evidence mismatches).
- Existing `GET /api/v1/health` must remain compatible. No destructive unapproved change to the existing database; no superuser app runtime, no LAN bindings.

## Execution and approval gates

1. Product Lead reviews this brief and records **actual executor, exact available model ID, reasoning and independent review**, not merely candidate Codex Sol High. Founder authorizes a specific S0-B local execution scope before Harness starts. The current §20 permits **brief only**.
2. Engineer first publishes a **minimal schema/DTO matrix** for review; do not confuse this with approved persistent DB changes. Any new PostgreSQL tables, migration history, roles/DBs, privileges or rollback of persistent objects on `skillbot_s0_dev` require specific Founder permission naming operations and target DB before local execution. No elevation/service restart/new software installation implied.
3. After approval, Harness branches from current main without destructive git operations, implements B1/B2/B3 only, adds migration tests and actual CI evidence, posts sanitized report to existing `/SkillBot/work/task-15/`, pushes draft PR. No merge or next-slice coding.
4. Engineering Lead reviews diff, constraint correctness, migration rollback and contract snapshots. Product Lead alone accepts S0-B and authorizes future S0-C.

## Definition of Done (S0-B only)

- Documented reviewed mapping from approved §10 contract boundaries to minimal schema and runtime validators.
- Reproducible `up/down/up` schema migrations in **disposable CI PostgreSQL 17**, with constraint tests, no unrelated object modification.
- Concurrent scoped uniqueness/idempotency constraint test, no claim of implemented worker semantics.
- Positive and malicious/invalid DTO tests; versioned API contract snapshots/fixtures and backward-compatible existing health endpoint.
- `npm ci`, lint, typecheck, tests, build and actual GitHub Actions job **green** for the candidate SHA.
- Windows runbook, secret-free .env examples, rollback/failure notes, exact environment/permission boundaries and links to evidence.
- No application behaviors from S0-C–H. Anything unrun is clearly **NOT TESTED/BLOCKED**.

**Decision request:** Product Lead confirm B1–B3 sequencing and model assignment; Founder approve execution and separately authorize any persistent local DB DDL. Until then: `S0-B BRIEF READY FOR REVIEW / IMPLEMENTATION HOLD`.
