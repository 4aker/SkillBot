# TASK-00015 / S0-D1 source handoff

**SOURCE ONLY / ALL EXECUTABLE CHECKS NOT RUN / NOT AUTHORIZED / SECURITY HOLD / NO MERGE.**

## Authority and preserved work

- [Founder-approved Product Lead handoff #6710485282](https://github.com/4aker/SkillBot/pull/13#issuecomment-6710485282) and [Engineering Lead specification #6710014608](https://github.com/4aker/SkillBot/pull/13#issuecomment-6710014608) read in full. Branch-specific instructions at **f6935290f1775c70c18daa37bdaea85feaf57292**, including AGENTS and TASK§35, govern this D1-only addition over C3 **901b43e06d0322140f49dd233548b8330e1917f6** (C2 e8892bbf3137b8d15011e97d2199dc7475d23652, C1 264cb2890d2e7db4af6f03d7dc4483196210298a).
- Read actual BASE, DEC-019, full C brief/threat matrix, S0-B contracts/migration and relevant C1/C2/C3 implementation/module/parser/repository sources; Document Workflow read during this session and relevant section reread. No new full historical Dropbox audit claimed. Frozen requirements, architecture and C1–C3 code unchanged.
- Existing `product/task-15-s0d1` tracked, not recreated/rebased. Local uncommitted root package.json dev-command fix and untracked .dsh skill installation carried across branch safely and **excluded** from D1 staging/commit. Nothing reset/cleaned/stashed/deleted. No edits to other PRs, diagnostic work or main.

## Authored observable behavior (NOT runtime proof)

Both inputs create an **unselected** owner-bound Journey and return a typed, clearly synthetic choice. Selection is an explicit second POST; no automatic install/consent/attempt.

| Entry | Supported deterministic fixture examples | Truthful refusal |
| --- | --- | --- |
| A: bounded natural language | meeting/meetings/minutes/встреч/совещан → fixture:meeting-notes; table/spreadsheet/CSV/таблиц → fixture:table-review | zero matches404, multiple matches400, malformed/blank/oversize400 |
| B: exact identity or inert URL | fixture:meeting-notes / fixture:table-review; exact https://fixtures.skillbot.invalid/meeting-notes or /table-review | unknown identity/URL404; malformed/userinfo/non-HTTP(S)400; no URL fetch, redirect, preview, ZIP or SKILL.md processing |

Two revision **d1-v1** fixtures; fixed target `{fixture:true,product:S0_MOCK,surface:TEST_SURFACE,method:MOCK}`. Compatibility **UNKNOWN**, never supported/installed/verified. Reserved .invalid URL compared as text only. No discovery service/LLM/vendor/catalog integration. Equal A/B UI paths, preserved input when switching, explicit Skill and target checkboxes, no fake success after errors.

### Proposed test-only private API

- POST `/api/v1/journeys`: existing strict CreateJourneyRequest; returns201 ResolvedJourneyResponse.
- GET `/api/v1/journeys/:journeyId`: owner-only read for choice/selection within test composition; not a G restore implementation.
- POST `/api/v1/journeys/:journeyId/selection`: existing strict SelectJourneyRequest; returns200 same Journey with selected fixture+target.

All D1 controllers exist **only in JourneyTestModule**, an explicit disconnected disposable-test root. Production AppModule/main and Web App/main unchanged; **nothing newly exposed or mounted**. C3 session root is not composed with private controllers: no anonymous exceptions. Future runtime supplies cookies/current proof through separately authorized session integration. The D1 Web component has no default live client: absence displays disconnected notice and disables submits. No session bootstrap/retry/storage fallback, owner/body authority, URL navigation or bearer in URL/localStorage. Typed client only relative API paths, same-origin credentials, volatile injected CSRF and no-store; no auto retries after uncertain write outcome. Existing health UI remains actual App.

### Additive contract justification

S0-B CreateJourney/SelectJourney/JourneyResponse reused unchanged. New `d1-schemas.ts` exports strict `SyntheticFixtureChoiceSchema` + `ResolvedJourneyResponseSchema` so Web receives authoritative synthetic metadata instead of implementing resolver/domain policy. Response nests existing JourneyResponse and enforces matching selected identity/revision/target. No old schema/error enum/snapshot changes; additive exports only, independent contract test source. HTTP errors use existing S0-B ErrorResponse shape/codes;413/415 map existing VALIDATION_ERROR,405 REQUEST_FORBIDDEN with actual status. Resolver misses and foreign/unknown resources use generic404 at HTTP boundary (requestId differs only for correlation).

## Security / SQL boundaries

- Existing C2 PrivateRequestGuard is default APP_GUARD via explicit factory; no public bypass decorators or changed auth semantics. Stable owner/digest taken only from C2 WeakMap context, no owner fields in DTO. Origin/Host/CSRF/header rules preserved; invalid principal401, Origin/CSRF403, foreign/unknown404.
- Closed repository create/read/select operation set: exact operation keys and strict DTO validation, fresh snapshot before awaits, no SQL/callback/owner/client capability export. All journey reads/updates predicate owner; existing OwnedResourceRepository requireOwned reused. Client IDs never authority.
- Mutations lock **presented digest** in guest_sessions; fresh post-lock clock/digest/id/revocation/expiry checks, same transaction as domain writes; active recheck before COMMIT, selection write has active-digest predicate. Session rotate/revoke serialize on same lock. Lock250ms/statement1s/idle transaction2s; acquisition bounded1s by D1 pool. No RLS or multi-tenant DB isolation claim beyond reviewed server predicates.
- Create→INSERT only journey, server UUID/timestamps, no catalogue mutation/seed. Selection→row lock journey then fixed fixture/revision/target lookup + owner-predicated UPDATE; missing seeded fixture causes503/rollback, never synthetic success. Re-selection only same resolved fixture in D1; E/F consent/operation rules deferred, not bypassed.
- All success/errors no-store/nosniff/no credentialed CORS/ETag/Set-Cookie. Raw ServerResponse.end avoids private conditional304; HEAD denied by guard. Generic bounded errors strip driver/SQL/headers/body. No application logs added.
- D1 requires raw bodyParser:false, no earlier parser/CORS/cache. Raw bounded8KiB UTF-8 JSON stream (max2000-char DTO text),1s stream timeout, duplicate-key scan including escaped-equivalent keys, strict Zod unknown-field denial; query/method-override/consumed parser/encoding/framing rejected. Error closes keepalive to avoid unread bytes leaking into next request. No upload parser.
- **No migration/SQL baseline bytes changed, no DB contacted or grants issued.** Existing s0_guest_app is guest-only and cannot run D1 domain SQL today. Test module still targets that exact disposable identity with extra opt-in; it does **not** broaden grants, impersonate probe/migrator or claim identity flags prove permission. Before any run/exposure: independent grant review (USAGE; existing guest SELECT/locking rights; SELECT fixture refs/targets and owner-predicated journeys; INSERT journey columns; narrowly scoped UPDATE selected_skill_id/selected_skill_revision/target_selection_id/updated_at sufficient for row locking), separately authorized fixture seed/setup identity. No runtime catalog INSERT/UPDATE/DDL/DELETE, consent/attempt/evidence/outbox grants or persistent local skillbot_s0_dev rights. This note proposes review surface, not executable GRANT/seed authorization.

## Written test sources — ALL NOT RUN

| Source | Positive and negative intent |
| --- | --- |
| fixtures/synthetic-fixture.resolver.spec.ts | A English/Russian supported tasks; B exact identity/inert URL parity; unknown/ambiguous/malformed/oversized input, hostile URLs/userinfo, owner/revision injection, no fetch call, fresh-copy mutation isolation |
| journeys/journey.repository.spec.ts | scripted SQL owner allocation/predicates, digest-lock-before-insert, foreign/unknown404, stale principal401, safe-context write403, forged context denial, rollback/release on COMMIT failure, wrong revision/no UPDATE |
| journeys/journey-http.policy.spec.ts | valid/escaped JSON, duplicate/escaped-equivalent nested keys, trailing/malformed/BOM, stream actual oversize413/media415/consumed-body refusal |
| journeys/journey.postgres-http.spec.ts | opt-in real PG17+Nest source: both A/B persist/select/read; two-guest read/select uniform404; missing/invalid cookie401, Origin/CSRF403; no-store/no cookies/no304/HEAD denial; malformed/duplicate/forged/query/override/media/forwarded/oversize no allocation; wrong target/revision; real transaction fault rollback; revoked/expired and stale guard context denial |
| journeys/journey-boundary.spec.ts | production remains health-only; explicit disposable root alone has JourneyController |
| contracts/test/d1.test.mjs | additive strict response, A/B compatibility, real/verified/owner fields and revision/target inconsistency denied |
| Web SyntheticJourney.test.tsx | disconnected no-fetch; equal A/B, no implicit selection, requires both checks, preserves input/inert URL, safe failures/no auto retry |
| Web journey-client.test.ts | relative same-origin/CSRF/no-store/no retry, invalid proof and invalid response refusal |

PostgreSQL test source intentionally **does not** create roles/grants/migrations or delete/reset fixtures. Setup uses separate existing migrator to insert only synthetic fixed references and two ephemeral guest rows; execution requires separately reviewed disposable PG schema/grants. No test helper is authorized to target persistent data. Controlled SQL error injection before COMMIT demonstrates intended rollback test, not a report that it worked. No claim of lock contention/commit-network-loss/idempotent create/E2E acceptance; additional integration fault/race/abort checks remain future execution scope. Existing C1–C3 integration sources in PR15 not merged into this sibling D1 branch.

## UI design guidance / future Playwright plan

Installed frontend-design read and used. Deliberate quiet workbench: paper#ffffff, blue-wash#edf4fc, navy-ink#172e4b, action#174ca8, line#8b9db5, error#9b2336. System sans avoids new fonts/network/deps. Left-aligned result-first form: `[equal A/B radios] → [one input] → [labelled fixture + explicit target]`. Critique against generic kit: avoided repeated cards/shadows/gradients/marketing stats; combined one result panel with a real sequential selection boundary. No fake progress/install CTA. Responsive controls, visible focus, labels/fieldset/legend, status/alert, focus on result, no automatic motion; actual accessibility/contrast/layout not runtime-verified.

**Planned Playwright MCP, NOT RUN / NOT AUTHORIZED:** after separately approved isolated runtime/role grants/session composition, test320/768/1280px and zoom, no horizontal scroll, keyboard radio/select/text/checkbox/form navigation/focus, both A and B identity/URL routes, input preservation, busy double-click guard, unknown/ambiguous/401/403/404/503 and lost-response truthful states, explicit Skill+target selection, no real URL requests/navigation, no production D1 routes, no cookie/localStorage/log leaks, screenshots of entry/result/error/mobile. Use only synthetic isolated browser contexts, no real credentials, no untrusted content. Browser tooling installation is not execution permission; **Playwright MCP was not invoked** for this task.

## Checks / dependencies / stop

Only source inspection and Git whitespace/scope/provenance checks; no Node/npm/lint/typecheck/build/tests/import/SQL/CI/Playwright/browser/app execution. Static source review cannot establish compilation/DI/SQL privileges/parser timing/browser correctness. Exact commit and Draft PR in external handoff to avoid self-reference. Before push verify current workflow triggers/heads and C123 gate; no skip-ci dependency. No root package/lock, baseline SQL, workflows, C1/C2/C3, health or production entrypoint changes staged.

Remaining gates: independent Engineering Lead exact-SHA source/security review, Product Lead acceptance, separate disposable D1 roles/grants/seeds/session integration and controlled runtime authorization; C123-QA-02 deferred not waived; historical full npm2critical/8moderate unresolved; prior exception **2026-11-07T21:59:00Z** unchanged/not renewed. This code is not live user value, D/E/F/G/H or frozen BASE completion. No network Skill/vendor operations, merge/deployment/new infrastructure. Dropbox connector unavailable; Product Lead must arrange/verify substantive-context retention in existing `/SkillBot/work/task-15/`; no upload claim. **STOP after source handoff.**
