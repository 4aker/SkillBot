# TASK-00015 — S0 Foundation: First Executable SkillBot Vertical

**ID:** `00015`  
**Status:** `approved_for_implementation` — Founder approved controlled local-only S0 coding; implementation not yet evidenced  
**Requested by:** Founder / Product Owner — "давай S0" (2026-10-28)  
**Coordinator:** Product Lead  
**Reviewers:** Solution Architect (architecture/trust boundaries), Engineering Lead (delivery, effort, testing)  
**Implementation owner:** To be confirmed after approved review  
**Date:** 2026-10-28  
**Source of Truth:** GitHub `4aker/SkillBot`, `main`  
**Working Space:** Dropbox `/SkillBot/work/task-15/` only when reports are needed

## 1. Purpose and scope boundary

Build the **first production-evolvable vertical slice of SkillBot**, not a disposable proof of concept or a substitute for frozen BASE v1.0.0. Verify a complete **mocked** guest journey for both equal entry paths: (A) intent-based Skill discovery, (B) already-known Skill identity/URL. The slice exercises guest identity/ownership, selected Skill, target assessment using a synthetic fixture, scoped consent, durable operation state, truthful unverified evidence, resume and idempotency.

S0 is an enabling foundation, NOT a complete end-user release. BASE F1–F7 stay fully in scope for later S1–S8; none may be dropped by interpreting S0 as MVP.

## 2. Approved technology / constraints

Founder-approved **DEC-019**: React + Vite + TypeScript Web, **independent NestJS + TypeScript** API, PostgreSQL. One authoritative domain/backend exposing versioned HTTPS-compatible `/api/v1` contracts to Web and potential Desktop/Telegram clients. Worker/outbox and isolated read-only Inspector boundaries must be explicitly planned; implement only the S0 infrastructure necessary for a verifiable durable journey, not an unneeded full external content-inspection pipeline.

Web starts as SPA. Use React Router-friendly route/component/data-access boundaries for potential future prerender/SSR; **no required Next.js migration, no SSR/SSG work in S0**. Keep domain/authorization/consent/evidence logic out of React components. Prefer reproducible local setup and low-cost test infrastructure; do not select paid hosting, region, provider, billing or retention policy without Founder approval.

## 3. Mandatory source read / no invented assumptions

Read actual contents of:
- `project-docs/product/SKILLBOT_DECISIONS_CLEAN.md` (DEC-013, DEC-016–019);
- `project-docs/product/SKILLBOT_FUNCTIONAL_BASE.md`, `project-docs/product/functions-version/SKILLBOT_FUNCTIONAL_BASE_v1.0.0.md`;
- `project-docs/product/PRODUCT_VISION.md`, `project-docs/product/PRODUCT_TEAM_WORKFLOW.md`;
- `project-docs/governance/CONTEXT_RECOVERY_PROTOCOL.md`, `project-docs/governance/DOCUMENT_WORKFLOW_PROTOCOL.md`;
- `work/task-13/RESULT-v1.md`, `work/task-14/README.md` (especially §§13–15), this task and role instruction;
- Relevant full Dropbox reports: `TASK_00014_ENGINEERING_LEAD_IMPLEMENTATION_PLAN.md`, `TASK_00014_SOLUTION_ARCHITECT_TECHNICAL_ARCHITECTURE.md`, both Vite long-term assessments and client/channel deltas as needed.
Include read receipts/limitations. Pre-DEC-019 Next.js-first designs remain historical input, **not** current stack authority.

## 4. Proposed S0 deliverables (reviewable, not yet engineering start permission)

### S0.1 Monorepo/project bootstrap
- Small maintainable TypeScript workspace for `web`, `api`, shared versioned API contracts/SDK, minimal worker where required; a reproducible developer setup.
- React/Vite Web with router and minimal result-first interface for A and B fixture journeys; no unnecessary visual design system or extensive catalogue UI yet.
- NestJS modules separated by responsibilities: fixture discovery/known-Skill resolution, target route assessment, guest/journey, consent, operations and evidence; avoid premature microservices.
- PostgreSQL schema and reversible migrations for guest owner, journey, chosen Skill identity/revision, target surface, consent receipt, attempt/idempotency and evidence/status. Exact entities to be validated by reviewers.

### S0.2 End-to-end mocked guest journeys
1. Anonymous visitor opens Web and starts (A) intent query or (B) known Skill reference; both resolve to a clearly labeled **synthetic test fixture**.
2. User picks a specific fixture Skill and test target/method; eligibility/compatibility can be `UNKNOWN`, without misrepresenting real vendor authorization.
3. User gives **scoped test consent** bound to Skill identity/revision, target, method, actor and expiry; no production account or platform rights are implied.
4. App creates a durable mocked operation; mock adapter can return e.g. `USER_ACTION_PENDING` and then `UNVERIFIED/OUTCOME_UNKNOWN`, never `INSTALLED` without qualified platform evidence.
5. Refresh/close-and-return within permitted same-guest session restores the correct journey and attempt; after operation user may stay in SkillBot.
6. Double click / retry with same idempotency key does not spawn a second operation; an uncertain external-effect outcome must not be blindly retried.
7. Expired/invalid resume handle, replay and cross-guest access are denied. Test no unsafe cross-tenant cache or guest/session leakage.

### S0.3 Technical safety foundation
- Auth/session ownership for anonymous guest with secure-cookie/session strategy and server-side authorization; never store sensitive credentials in localStorage.
- Validate typed inputs and API outputs at runtime; OpenAPI or equivalent versioned contract snapshot; consistent errors and pagination conventions for later discovery.
- Transactional operation identity + outbox/worker delivery for a **mocked** action; clear separation between attempt, platform acceptance/discovery and actual invocation; traceable event/evidence timestamps; crash/restart recovery tests.
- No real untrusted ZIP unpacking or URL fetching in this slice; Inspector interface and explicit isolation requirements are documented, but its full implementation belongs to S2 unless review establishes a security-critical S0 dependency.
- No arbitrary remote execution, real platform credentials, live writes, third-party package mirroring or unsupported “installed” claims.

### S0.4 Quality gate / handoff
- Automated formatting/lint/strict TS checks; domain and state machine unit tests; API integration/DB migration tests; Web E2E for both A/B journey flows, refresh/resume, consent, idempotency, replay/expiry and cross-guest denial.
- CI green; local setup reproducible; README describing dev commands, architecture boundaries, configuration and fixture limitations; explicit unimplemented capabilities and unresolved production blockers.
- Reviewer acceptance evidence: API contract, migrations, representative screenshots/test execution log, security negative cases and known limitations.
- Mock UI must clearly identify all synthetic content and results as **not** a completed real Skill installation.

## 5. Proposed Definition of Done

S0 may be accepted for technical completion only when:
- An anonymous user starts **either A or B** and reaches a fixture selection and scoped consent screen without account registration.
- One mocked target attempt is durable in PostgreSQL, status shown truthfully, and page refresh resumes that specific attempt.
- Repeated user action does not create duplicate attempts/external mock effects; timeout/unknown state triggers no blind re-execution.
- A different guest cannot see/redeem/update another guest's journey/attempt; expired/used handles are rejected.
- DB migration up/down, API contract checks, unit/integration/E2E and CI all pass in a reproducible local environment.
- API/domain boundaries are usable by later Desktop/Telegram without dependence on Vite/React.
- No vendor installation, source redistribution, platform read-back or completed BASE claim is fabricated.

## 6. Out of scope (explicitly deferred without removing BASE requirements)

- Real external source indexing and 2 lawful independent sources (S1).
- Actual ZIP/SKILL.md/URL inspection with isolated processing and rights verification (S2).
- Real capability matrix for a selected target/platform/surface/plan (S3).
- Real user-consented remote/native install or handoff and vendor account operations (S4).
- Independently confirmed installation/discovery/invocation evidence (S5).
- Full account registration, saved Skills and Workspace/guest merge (S6).
- Full advanced adaptive interface polish (S7); foundational results-first UX is IN scope from S0.
- Full Desktop binary or OS executor, Telegram, live cross-device one-time bearer handoff, SSR/SEO pipeline, payment/billing, paid cloud infra.
- No change to frozen BASE F1–F7, no claim of production readiness after S0 alone.

## 7. Required technical review before implementation

**Solution Architect — focused review:** assess domain decomposition, contracts, threat/trust boundaries, guest ownership, consent receipt/evidence semantics, outbox and mock adapter state model; identify **blocking** omissions or overengineering against DEC-019 and future channels. Return precise changes; avoid reopening stack comparison or initiating another broad research round.

**Engineering Lead — focused review:** translate into implementable sub-slices with dependencies, minimal repo/runtime setup, migrations, CI/QA, mock API contracts and security regression; state estimates as ranges with assumptions and critical path, demonstrate earliest runnable vertical and exact acceptance evidence. Do not code/deploy; distinguish local environment from unapproved infrastructure spending.

**Product Lead:** reconcile both reviews and prepare one implementation-ready approved task revision; Founder signs off on S0 implementation authority and any spend/infra/account permissions. Avoid automatic dispatch to coding agents until then.

Suggested Dropbox report paths:
- `/SkillBot/work/task-15/TASK_00015_SOLUTION_ARCHITECT_S0_REVIEW.md`
- `/SkillBot/work/task-15/TASK_00015_ENGINEERING_LEAD_S0_REVIEW.md`

## 8. Pending decisions / sequencing

**Already decided:** DEC-019 stack, frozen F1–F7, Web-first direction and production-grade BASE ambition.

**Not approved by this draft:** production hosting/region, expenditures, vendor accounts, release supported target, sources and legal reuse, installation verification grade, privacy/retention numbers, Desktop in first release, local desktop framework, cross-device bearer policy, actual engineering start.

TASK-00014 remains `review` for residual material choices; **TASK-00015 is `draft` for specialist review**, not implementation. If reviewers identify a true blocking dependency, bring it to Founder with alternatives rather than silently choosing policies.


## 9. Specialist review handoff (Founder authorized, 2026-10-28)

Founder explicitly agreed to proceed with two **independent documentary reviews**, not to start S0 implementation. Reviewers should use §§1–8 of this canonical task and deliver separate Dropbox reports:

- **Solution Architect:** architecture/trust-boundary review, guest ownership, consent/evidence, idempotency/recovery, public API, unnecessary scope. Verdict `ACCEPT / ACCEPT WITH CHANGES / REWORK`, ranked blockers, minimal architecture. Output: `/SkillBot/work/task-15/TASK_00015_SOLUTION_ARCHITECT_S0_REVIEW.md`.
- **Engineering Lead:** implementation readiness and dependency slices, repo bootstrap, data/API/contracts, mocked A/B journeys, tests/CI/security, estimates/risks, DoD. Verdict `READY / READY WITH CHANGES / NOT READY`. Output: `/SkillBot/work/task-15/TASK_00015_ENGINEERING_LEAD_S0_REVIEW.md`.

Both must read actual required sources, remain independent until reporting, preserve DEC-019 and BASE v1.0.0 and avoid code, deployments, paid infrastructure, vendor operations and automatic Next.js reconsideration. Product Lead reconciles both before presenting a Founder approval gate for implementation. **Status remains `draft`; this handoff is a review authorization only.**

## 10. Product Lead reconciliation of independent reviews (2026-10-28)

**Both reviews received and read in full:**
- Solution Architect `/SkillBot/work/task-15/TASK_00015_SOLUTION_ARCHITECT_S0_REVIEW.md` — `ACCEPT WITH CHANGES`.
- Engineering Lead `/SkillBot/work/task-15/TASK_00015_ENGINEERING_LEAD_S0_REVIEW.md` — `READY WITH CHANGES`.

**Disposition:** accept both focused reviews, update the S0 acceptance specification with the following binding design constraints. These technical clarifications do **not** authorize implementation. DEC-019 remains fixed; BASE v1.0.0 unchanged.

### Mandatory S0 contract corrections (resolves Architect B-01–B-03)
1. **Guest identity and ownership:** opaque high-entropy guest token only via HttpOnly cookie, Secure when HTTPS (explicit local-dev exception), appropriate SameSite, server-side stored token digest, expiration/rotation/revocation and CSRF/Origin controls for mutations; explicit authenticated server-side ownership guard on every private Journey, Consent, Attempt, Evidence read/write/status poll. Journey IDs, IP, UA, URL links are not authorization.
2. **Consent and evidence:** store scoped test consent with principal, immutable synthetic Skill origin/version, target product/surface, method, actor=MOCK, action, grant time, expiry, policy version; attempt scope must match the consent and owner, altered selection invalidates consent. Operation state and evidence signals are separate. Synthetic adapter cannot generate verified platform acceptance, discovery, installation, invocation, or user-visible `INSTALLED`; `UNVERIFIED` is evidence/UI qualification, not automatically an operation state.
3. **Idempotency/outbox atomicity:** same PostgreSQL transaction creates attempt and outbox event with uniquely scoped (owner, action, idempotency key) and immutable request fingerprint. Same key/same payload returns the same attempt; key with different payload returns HTTP 409. Worker claims jobs atomically with bounded lease/retry; simulated ambiguous effect remains UNKNOWN without blind external redispatch. Do not assert exactly-once third-party semantics.

### Additional acceptance details and scope resolution
- **A and B fixtures:** common immutable `SelectedSkillRef` with synthetic ID/version and `fixture=true`; B URL is inert text only, never fetched; no ZIP parsing, external source or vendor calls in S0.
- **Restore vs one-time handle:** **S0 uses same-device cookie-backed restore** plus authorized server-side journey GET. Remove mandatory single-use resume-handle/replay test from S0 DoD where it presupposes an unbuilt handle. Instead test expired/revoked sessions, copied journey IDs, owner isolation and repeated operation submission. Explicit one-time resume tickets/cross-device bearer transfer remain deferred. Do not claim testing replay for a non-existent token feature.
- **Worker:** retain minimal real local DB-backed lease/outbox mock runner with deterministic `CRASH_AFTER_MOCK_EFFECT_BEFORE_ACK` fault injection and no duplicate *logical* recorded effect on recovery; no external write/complex integration engine.
- **Web/backend boundary:** React UI consumes runtime-validated `/api/v1` contracts; Nest/domain own all decisions. Guest data never shared-cacheable; contract tests for future non-Web clients, no Desktop binary.
- **Security and quality:** CSRF/CORS/cookie configuration, negative cross-guest enumeration and consent expiry/version mismatch, concurrent same-key 20-request test, 409 changed payload, worker restart, no fake verified evidence, migration up/down and full CI/E2E remain required.
- **Local-only fixtures:** ephemeral configurable test session/consent TTLs; no production retention/geography policy implied, no real user uploads or accounts. No paid services or production deploy.
- **Exact libraries:** package manager, ORM/migrations, API validator and DTO generator are routine engineering selections after authorization and do not require new Founder technology decision unless they contradict DEC-019.

### Engineering sequence and effort
Engineering Lead recommends S0-A through S0-H: (A) bootstrap (2–4 engineer-days), (B) contracts/migrations (2–4), (C) guest/session/ownership (3–5), (D) mock A/B fixture flow (2–4), (E) scoped consent and evidence (3–5), (F) transactional outbox/worker/idempotency (4–7), (G) status/restore (2–4), (H) tests/CI/handoff (3–5). **Total 21–36 engineer-days** before contingency; illustrative reserve 15–25% gives **~24–45 engineer-days**. Not calendar duration, quote, or authorized budget. Replaces old Next-oriented S0 estimate, not additive to it.

**Product Lead review verdict: `READY FOR FOUNDER S0 EXECUTION GATE`** after these explicit contract corrections; no further stack research or broad architecture round necessary.

**Outstanding immediate gate:** Founder explicit permission for **local-only S0 coding**, allowed Git branch/write ownership and no-cost resource envelope. Until that permission: this task remains `draft`, and no code, branch, vendor action, paid infra or deployment is authorized. Target, two source rights, vendor evidence grade, Desktop release and production region/hosting/retention are later gates and do not block synthetic local S0.


## 11. Founder S0 execution approval and cross-device sequencing (2026-10-28)

**Founder approved** the S0 local-only implementation boundaries proposed by Product Lead: DEC-019 React/Vite+NestJS+PostgreSQL; separate Git branch; Engineering Lead-directed AI-agent implementation; local/no-cost tooling; no production deploy, paid services or live vendor/Skills account writes; review/acceptance against S0 DoD. This is permission to begin controlled S0 coding within these boundaries, **not** a claim that coding has started or been completed. Assign implementing agent and repository branch through Engineering Lead; use ordinary review/merge controls. Status becomes `approved_for_implementation` (implementation not yet evidenced).

**Agentic delivery planning correction:** the historical estimate of 21–36 engineer-days (plus reserve) from Engineering Lead remains as attributed context only, **not** a delivery calendar, owner time allocation, budget or success metric. Progress is assessed by verifiable S0-A…H artifacts, automated and independent review gates, recorded AI/tool/CI spend where applicable, rework and blockers. No invented agent duration or expenditure prediction.

**Founder concern — cross-device continuation cannot be deferred indefinitely:**
- In S0 implement same-device refresh/return using secure guest session and server-side owned Journey; do NOT introduce a premature transfer token/privilege bridge.
- In S0 reserve channel-neutral `SelectedSkillRef` + Journey reference/intent and API/actor boundaries, so handoff can be introduced without rewriting business state.
- **Cross-device handoff is a mandatory dependency before the first real workflow that requires continuing from Web on a different client (e.g. Web → Desktop)**; scope it into the earliest such client/integration slice, rather than as an unspecified "later" feature. It is not automatically required for S1 discovery-only or a fully Web-native S4 route.
- Two candidate forms from TASK-00014 remain design inputs, **not yet approved policy**: synchronous short code requiring source-device confirmation, or asynchronous high-entropy one-time link redeemable after the source device is gone. Both carry only one public Skill identity + nonsecret intent, never vendor credentials, cookies, prior consent, guest history or files; destination requires fresh authorization/consent. No approved TTL, device-linking or account merge assumptions. Before coding real transfer, Founder approves the specific mode/expiration/abuse-prevention scope and its target workflow; test expiry, replay, prefetch, claim ownership and privacy.
- Product Lead must add an explicit handoff dependency/gate to the relevant later task (likely the first Web→Desktop integration), not silently remove it from BASE or wait until post-release.

**Immediate next action:** Engineering Lead may prepare the implementation branch and agent task breakdown for S0; execution proceeds only inside authorized local boundary, with separate review and QA. No S1–S8 live work authorized by this approval.


## 12. AI model assignment for S0 execution (2026-10-30)

Founder approved `project-docs/governance/MODEL_ASSIGNMENT_POLICY.md` v0.1.0. **Product Lead** now specifies provider, exact available model, reasoning, risk, required review and escalation for every execution-ready S0-A…H handoff. **Engineering Lead** controls engineering scope, execution in the Founder-tested **DeepSeek Harness**, tests, safety stop and technical acceptance, and reports when reassignment is needed. There is no separate model-approval gate or new agent role.

**Readiness:** Codex subscription integration is Founder-confirmed tested; DeepSeek API purchase/connection is pending and cannot be assigned as if already live. Kimi remains an option for later evaluation. Start with available Codex when necessary. Low-risk routine work may switch to validated DeepSeek Flash once connected; security-sensitive guest, consent/evidence and outbox require strong reasoning and independent review. Historic engineer-day estimates are not agentic delivery commitments. Implementation permissions and constraints remain as authorized in §11.


## 13. S0-A execution handoff — API readiness and initial model assignment (2026-10-30)

Founder confirmed DeepSeek API connected and tested in the existing DeepSeek Harness. This supersedes §12's *pending API* operational note; S0 authorization remains local-only as in §11.

**Assigned starting work:** S0-A — project bootstrap only, on a separate feature branch in the existing `4aker/SkillBot` monorepo. **Executor:** DeepSeek Harness. **Provider:** DeepSeek API. **Model:** DeepSeek V4.1 Flash (confirm exact configured identifier before launch). **Reasoning:** High (confirm supported setting before launch). **Risk:** medium (environment/bootstrap). **Fallback:** Codex subscription, GPT-6.1 Sol Medium if the DeepSeek route fails repeatedly despite corrected instructions/environment, reassigned by Product Lead. **Review:** Engineering Lead; architect only if architecture boundary is disputed.

**Engineering Lead to execute:** branch from current `main`; inspect repo and canonical task/DEC-019; bootstrap minimal TypeScript workspace, `apps/web` React/Vite, `apps/api` NestJS, shared contracts layout, local PostgreSQL via Docker Compose or equivalent, reproducible commands, env examples, basic health checks, starter CI. Make no speculative domain implementation S0-B–H. Do not commit secrets, purchase infrastructure, deploy or claim a real Skill integration. Confirm actual package-manager/migration choices in engineering handoff. Document commands for Windows local operation and test evidence. Push branch and open PR (do not merge until review); report branch, commit SHA, checks, blockers and observed model/API spend if measurable.

**Acceptance gate:** clean local setup reproducible by Founder; Web and API boot, local DB connects, baseline checks/CI pass; documented limitations. If any tool/model setting is unavailable, report the exact configured alternative before execution. The model assignment does not waive technical review or authorize follow-up stages automatically.


## 14. Handoff clarification for S0-A (2026-10-30)

Current flow is **ChatGPT Engineering Lead -> GitHub task -> Founder manually starts local DeepSeek Harness Coding Agent -> feature branch/PR -> Engineering Lead review in ChatGPT -> Product Lead acceptance**. Engineering Lead does **not** have native access to Harness and must not be asked to create the local branch or inspect the model selector himself. Founder verifies selected model/reasoning in the Harness UI. For local execution, use root `AGENTS.md`; do not install separate role agents/skills at this stage. The previous S0-A scope, authorized stack and initial DeepSeek Flash High assignment remain unchanged, subject to supported model setting. Docker is presently unavailable on Founder's Windows host; agent must disclose unrun Compose/PostgreSQL checks rather than claim S0-A acceptance. Local shell is unsandboxed; restrict commands and prompt for confirmation on sensitive operations. No coding has yet been evidenced by this handoff clarification.


## 15. Mandatory local environment readiness gate (Founder intervention, 2026-10-30)

**STOP: S0-A coding is on hold until prerequisites are demonstrably operational.** Earlier instructions to start implementation despite missing Docker are revoked. Product Lead owns this gating mistake and will not classify S0-A as started or accepted without evidence.

**Confirmed:** local `E:\SkillBot` clone at `13d4c77`, clean `main`; Git 2.54.0, Node 22.22.3, npm 10.9.8; DeepSeek Harness shell currently works via `dsh-pwsh-local` but is **not sandboxed**. **Missing/unverified:** Docker Desktop / Docker Compose / Docker Engine; WSL 2 version, Windows requirements, BIOS virtualization and test PostgreSQL runtime. No code branch or S0-A implementation yet.

**Execution sequence:** (1) read-only preflight of Windows version, CPU virtualization, WSL 2, Docker CLI/daemon/Compose and available storage; (2) propose minimum corrections, obtain Founder approval before system installation, Windows feature changes, reboots or policy/security changes; (3) validate `docker version`, `docker compose version`, `docker info` and a disposable PostgreSQL container health/query with explicit consent, leaving no credentials or resources behind; (4) only then release S0-A bootstrap to Coding Agent. Do not modify Harness composition or grant broader access. ChatGPT Engineering Lead writes/reviews technical instructions and evidence but has no direct local machine access; Founder launches diagnostics through Harness. A missing prerequisite is a **blocker**, not a test to skip.


## 16. Product Lead P3-N disposition and S0-A environment gate (2026-10-31)

Engineering Lead reviewed PR #4 (`docs/task-15-p3n-result`, commit `e429953fbbdb0bddb8d6d61e6ccca98d28116d18`) and accepted **P3-N TECHNICAL PASS WITH SECURITY EXCEPTION**. The native PostgreSQL 17.11 Windows service, loopback-only listener, authenticated temporary least-privileged database/role, SQL after service restart, and scoped cleanup are evidenced in `work/task-15/S0-A_P3N_RESULT.md` (PR #4) and Dropbox `/SkillBot/work/task-15/TASK_00015_P3N_POSTGRES_READINESS_EVIDENCE.md`. This independent review assesses the submitted evidence; it is not a live rerun. The P3-N environment preflight gate is **accepted** for local-only S0-A. This supersedes section 15's Docker-specific prerequisite for this host: Docker Desktop/WSL are **not** required for the approved native PostgreSQL route; do not install them for S0-A. PR #4 remains an evidence PR until separately merged after normal review.

**Explicit security risk disposition:** Founder previously provided the PostgreSQL superuser password through chat and declined rotation; Product Lead acknowledges the exposed-credential risk **only for isolated, localhost-only, non-production development on this machine**, not for staging/production or credentials reused elsewhere. Avoid storing or repeating any secret, using postgres superuser as the app identity, or enabling remote DB connections. Prefer private local credential input for subsequent operations. Escalate if the environment scope changes; rotation is recommended but not an enforced S0-A blocker for this risk-accepted local scope.

**S0-A release:** local-only S0-A bootstrap may proceed under prior Founder S0 implementation approval in section 11 and section 13 scope. Engineering Lead owns a focused technical execution brief using native PostgreSQL (no Docker dependency), including an application-specific non-superuser local DB role/database as needed and approval for any new system/data mutations not already covered. DeepSeek Harness executes only after the brief is published in GitHub and Founder starts it locally. A separate feature branch/PR, working checks/CI and Engineering Lead review are mandatory; no automatic merge, production deployment, paid resources, or S0-B–H scope expansion. Product Lead handles acceptance.


## 17. Product Lead next execution handoff — S0-A (2026-10-31)

**Status:** Engineering Lead technical execution brief pending. Do not dispatch implementation merely from this paragraph. P3-N accepted in §16; **native PostgreSQL on Windows 10** is the development route, without Docker/WSL. S0-A implementation remains inside the already approved local-only scope of §§11,13–14.

**Model assignment (MODEL_ASSIGNMENT_POLICY v0.1.0, Risk-first):**
- **Executor:** local DeepSeek Harness Coding Agent, manually started by Founder.
- **Provider:** verified DeepSeek API connection.
- **Initial model:** DeepSeek V4.1 Flash, **High reasoning**, as already assigned in §13; verify the **exact live model identifier** and whether High is supported before launch. If it differs, record the actual available identifier/reasoning and request reassignment from Product Lead rather than inventing an API model name.
- **Risk:** medium (workspace/bootstrap and local integration).
- **Review:** Engineering Lead, with executable Web/API startup, real native PostgreSQL connectivity, baseline lint/TS/test/CI evidence. Product Lead accepts the reviewed task result.
- **Escalation:** one diagnosed corrective iteration for a bounded model error; if repeated or model unavailable, Engineering Lead reports evidence to Product Lead, who may reassign to verified Codex GPT-6.1 Sol Medium (subject to actual available model labels). Do not silently switch providers or reasoning.

**Engineering Lead action:** publish one focused, git-readable **S0-A execution brief** in the existing `work/task-15/` task context, using DEC-019 and the S0-A scope of §13. Specify minimal native PostgreSQL app database/least-privilege credential setup and explicit Founder authorization gate for any new persistent DB role/database changes; reproducible Windows commands, branch constraints, baseline CI, verification/DoD and known exclusions. No new tool evaluation, infrastructure research, S0-B–H scope, or independent model-policy debate. Harness cannot assume it can read PR comments via GitHub API; put actionable specifications in repository files. After Engineering Lead review and necessary permission, Founder starts Harness with a short pointer to the GitHub task; Harness pushes feature branch/PR and records actual model/reasoning, tests, blockers and measurable usage.


## 18. Product Lead review of S0-A Engineering Brief (2026-10-31)

**Verdict: ACCEPT — READY FOR CONTROLLED EXECUTION.** Engineering Lead's `work/task-15/S0-A_IMPLEMENTATION_BRIEF.md` on `main` is approved as the execution contract for **S0-A only**. Implement minimal npm workspaces, React/Vite Web, independent NestJS API with actual native PostgreSQL health query, contracts scaffold, CI and reproducible Windows runbook. No S0-B–H implementation, Docker/WSL install, merge or deployment.

**Model assignment:** DeepSeek Harness / DeepSeek API / DeepSeek V4.1 Flash / High reasoning / medium risk / Engineering Lead independent technical review; Founder must verify live identifier and supported reasoning before starting. Escalation to verified Codex Sol Medium only after documented failure and Product Lead reassignment, never silently.

**Start permission:** existing Founder-approved local S0 coding covers Git feature-branch scaffolding and routine non-destructive developer commands. **Hard gate:** no creation or modification of persistent PostgreSQL application database or role until Founder explicitly approves the exact proposed names, permissions and operations. Harness may proceed with code scaffold and report DB integration BLOCKED at that gate, without claiming passing tests. No secrets in repo or reports. All deliverables/acceptance follow `DOCUMENT_WORKFLOW_PROTOCOL.md`; draft feature PR for Engineering Lead review, then Product Lead acceptance.


## 19. Product Lead S0-A acceptance (2026-10-31)

**Decision: S0-A ACCEPTED (engineering and product acceptance on feature PR #5; merge pending).** Engineering Lead issued final `S0-A TECHNICAL PASS` against PR #5 HEAD `e986fcb5d422ecacb1921b4fd21e41f74fe03510`. GitHub Actions `41145321230` completed successfully on this exact HEAD. Existing retained GitHub result `work/task-15/S0-A_IMPLEMENTATION_RESULT.md` §7 and Dropbox evidence `TASK_00015_S0A_IMPLEMENTATION_EVIDENCE.md` §§8–9 support actual Chromium-rendered `API ok · PostgreSQL up` and Windows combined dev process start/shutdown. Prior checks cover native non-superuser PostgreSQL connectivity, healthy/degraded API responses, lint/typecheck/8 tests/build, and CI PostgreSQL service integration.

**Nonblocking follow-up:** outer Windows `cmd.exe /c npm.cmd` wrapper may remain at the batch prompt after Ctrl+C, despite API/Web child servers exiting and ports freeing. Do not widen S0-A scope for this cosmetic wrapper issue.

**Accepted limitations:** Windows execution evidence was produced by local Harness and reviewed documentarily, not independently rerun by Engineering Lead; actual exact DeepSeek model variant/High reasoning remains Founder-UI provenance pending, not an unsubstantiated claim. PostgreSQL administrator credential disclosure remains the explicitly accepted localhost-only non-production exception in §16.

**Integration gate:** PR #5 remains unmerged until explicit Founder merge approval; S0-B is not authorized by S0-A acceptance. Product Lead coordinates integration and separately assigns next execution stage/models under MODEL_ASSIGNMENT_POLICY. All implementation remains on the approved feature branch until merge.


## 20. Product Lead transition: S0-A merged; S0-B engineering brief requested (2026-10-31)

**Verified milestone:** Founder approved merge of S0-A PR #5, and GitHub confirmed merge commit `6aaafd5365b177de185dee9c1a5a5065af86598d` into `main`. Final Engineering Lead technical PASS and Product Lead acceptance are documented in §19 and PR #5. S0-A is closed as an implementation slice; BASE v1.0.0 as a whole is not implemented.

**Next slice:** **S0-B — API contracts and PostgreSQL schema/migrations** per §10 engineering sequence. Product Lead requests Engineering Lead to prepare a **focused git-readable S0-B implementation brief** under this existing `work/task-15/` context (do not implement code yet). Reuse committed S0-A monorepo, native localhost PostgreSQL 17, existing non-superuser `skillbot_s0_app`/`skillbot_s0_dev`, and current DEC-019. Clearly separate the schema/DTO/contract/migrations foundation from runtime guest session and ownership enforcement (S0-C), mocked A/B fixture workflows (S0-D), consent/evidence processing (S0-E), outbox/idempotency worker (S0-F), restore/status (S0-G), and full E2E (S0-H). Model data only to support already approved S0 contract boundaries; avoid premature behaviors, unnecessary entities and scope creep. Specify reversible migration approach, compatibility/versioning, secure DB least-privilege, realistic tests and acceptance evidence, and identify any required Founder approval for persistent DB mutations or new tools/services.

**Preliminary Risk-first routing (planning, not execution authorization):** S0-B covers schema ownership and versioned API contracts, so risk is **high for DB integrity/contract breakage**. Product Lead will choose exact executor/model/reasoning after Engineering Lead defines the bounded implementation/review units; candidate **Codex GPT-6.1 Sol High** for schema/migration/contract decisions, verified in the actual Harness; routine isolated scaffolding or docs may use a lower-cost tested model only when partitioned and independently reviewed. No fabricated model identifiers or automatic provider switching. Engineering Lead provides technical brief and review; Product Lead records final assignment before Founder manually dispatches Harness.

**Current gate:** Engineering Lead brief preparation/review only; no S0-B coding, production deployment, paid infrastructure, broad security/OS changes, destructive DB operations or automatic branch/merge from this section. Founder retains scope and high-impact DB mutation authorizations, as in §11 and the prior S0-A DB gate.


## 21. Product Lead disposition of S0-B engineering brief (2026-10-31)

**Brief review: ACCEPT — READY FOR CONTROLLED HANDOFF, NOT CODING AUTHORIZATION.** Engineering Lead's `work/task-15/S0-B_IMPLEMENTATION_BRIEF.md` is accepted as the S0-B scope and gate definition. B1 is the minimal PostgreSQL data dictionary and reversible migrations (subject to Engineer-reviewed schema/constraint matrix before code); B2 is runtime-validated versioned transport contracts without live endpoints/behaviors; B3 is tests/CI/docs. S0-C–H application behaviors remain out of scope. Reuse S0-A foundation and local native Postgres, no Docker/WSL requirement.

**Product Lead model assignment proposal (Risk-first):** executor local DeepSeek Harness manually initiated by Founder; provider Codex subscription; **Codex GPT-6.1 Sol / High reasoning for B1+B2** (high DB-integrity/contract risk) subject to verification of exact configured identifier and supported reasoning in Harness before launch. B3 may remain in the same bounded run for continuity and review, or be reassigned separately for routine isolated work only by Product Lead. Engineering Lead independent review plus appropriate constraint/concurrency/contract negative tests mandatory. If unavailable or repeated diagnosed failure, stop and report for Product Lead reassignment; no silent fallback, no invented model settings.

**Next handoff gate:** Founder authorization of this bounded S0-B implementation and separate explicit approval before any persistent local DB DDL (including creation of tables/history or applying/rolling back migration on `skillbot_s0_dev`). Engineer-approved schema/DTO matrix comes **before writing S0-B migration/code**; a proposal/matrix is not permission to mutate local DB. CI may use only disposable isolated service DB per brief. Distinguish CI tests from local mutation evidence. No production deployment, paid service or S0-C work; feature PR, Engineering Lead review and Product Lead acceptance required.


## 22. Founder authorizes bounded S0-B implementation (2026-10-31)

**Founder decision: APPROVED to begin controlled local S0-B work** under the accepted `S0-B_IMPLEMENTATION_BRIEF.md` and §21 Risk-first model routing. Authorization covers preparing the minimal schema/DTO matrix, Engineering Lead review of that matrix, and subsequently implementing only approved S0-B B1–B3 in a new Git feature branch and draft PR. Use existing local native PostgreSQL, no Docker/WSL or deployment. Founder manually starts a **new Harness session** and verifies configured Codex model/reasoning; Product Lead assignment: **Codex subscription / GPT-6.1 Sol / High**, subject to exact actual availability in Harness. If unavailable, stop and request Product Lead reassignment rather than silently substitute.

**Hold point:** Harness first prepares and publishes the B1 schema/constraint matrix and B2 DTO/contract matrix **without running migration code or modifying the database**, then Engineering Lead reviews/accepts the matrix. Founder separately authorizes *precise persistent local PostgreSQL DDL/target database operations* before any such execution; this approval does not permit migrations against `skillbot_s0_dev`, creation of local tables/history or destructive down-migration. Disposable GitHub CI DB migration tests follow the brief, within the authorized repository workflow. No S0-C–H behavior, secret writes, paid resources, OS/service changes, automatic PR merge or next-slice dispatch.


## 23. Product Lead S0-B matrix acceptance and bounded implementation release (2026-10-31)

**Decision: B1/B2 MATRIX ACCEPTED; proceed with S0-B B1–B3 code under previously granted Founder local S0-B scope (§22), with strict persistent-DB DDL HOLD.** Engineering Lead final `S0-B B1/B2 MATRIX TECHNICAL PASS` on PR #6 HEAD `c9582b5f23953cfcd988a20706f04f274ed7062e` confirms fixes to evidence-page / OUTCOME_UNKNOWN invariants and stable outbox `leased_at` constraint plus target fixture/seed and DB permission clarifications. Accepted source: `work/task-15/S0-B_SCHEMA_DTO_MATRIX.md` on existing draft PR #6. The document itself has proposal-era HOLD wording, now superseded **only for controlled implementation after this matrix review**, not for persistent local DB changes.

**Implementation assignment:** Existing Founder-initiated local Harness Codex subscription / `gpt-6.1-sol` High as Founder-reported and supported by Harness catalog; runtime exact selection remains Founder UI provenance. Risk: high for schema/transport compatibility. Engineering Lead independent code review and negative/constraint/concurrency tests; targeted Solution Architect consultation only if trust/domain boundaries change. If model/setting unavailable or repeated diagnosed failure: stop and report to Product Lead, no silent switch.

**Next authorized work:** Continue the same S0-B feature branch/draft PR #6. Implement B1 migration files and runner, B2 runtime validators/types and example contract snapshots, and B3 disposable CI PostgreSQL 17 up/down/up tests, QA and Windows documentation. Engineering Lead reviews actual code, tests, CI, contracts, and working-space evidence before any Product Lead S0-B completion decision. **Do not apply/create/drop/rollback any objects in persistent local `skillbot_s0_dev`, create new local DB/roles or modify permissions without a new Founder approval specifying target and DDL operations.** Any existing DB access should remain nonmutating and minimal; no superuser app identity. No S0-C–H, merge, production/vendor actions or paid infrastructure.

**Retention:** Existing Dropbox `/SkillBot/work/task-15/` remains the evidence working space. Harness reported connector unavailable; Product Lead must verify preservation of substantive engineering evidence before final S0-B acceptance. Matrix itself is committed in GitHub; do not misstate Dropbox upload as completed.


## 24. Product Lead S0-B final acceptance and merge authorization (2026-10-31)

**Decision: S0-B B1–B3 ACCEPTED for isolated local-development/CI scope, with explicit temporary residual security exception, not production approval.** Engineering Lead final technical/security review PR #6 #5722231062 accepted code after scoped Multer 2.5.0 remediation on feature HEAD `f88f96e15732fa994fae9bbf21ee4528032b9dcf`. Exact-head CI run `41189729452` successful, including production dependency audit 0, QA and disposable PostgreSQL17 migration integration; remaining dev/test/lint findings: 2 critical, 12 moderate, **unresolved**.

**Product Lead risk decision:** local-only trusted-input development and disposable no-real-secrets CI permitted until **2026-11-07 23:59 Europe/Chisinau**, not beyond. Stop/re-triage before untrusted scripts/PR code, secret-bearing or persistent-DB CI, public network exposure/dev server, upload endpoint, deployment, changed vulnerable worker/mocker/glob exposure, or deadline expiry. Do not describe remaining vulnerabilities as resolved. No S0-C or release authorization follows this acceptance.

**Working-space retention:** full implementation and security triage reports retained and re-read as Dropbox Paper in `/SkillBot/work/task-15/`; Founder transferred `TASK_00015_S0B_SECURITY_RETENTION_f88f96e.zip` there; Product Lead confirmed Dropbox file ID `id:8W9EsYZcSh4AAAAAAAAAdg`, correct 187466-byte size and readable extracted contents. Original package SHA-256 was reported by Harness but **not independently recomputed** over Dropbox bytes; this is a documented evidence-quality limitation, not proof of checksum match. CI manifest and PR #6 comment `6542056437` record details. No files deleted.

**Founder integration approval:** Founder said `давай` in response to proceeding with final S0-B decision and PR #6 merge. Product Lead may merge the reviewed exact feature HEAD after checking mergeability and CI. **Persistent local `skillbot_s0_dev` DDL is still not authorized** and may not be inferred from this source-code merge; schema changes were tested in disposable CI only. No S0-C–H dispatch or production changes.


## 25. Product Lead transition: request S0-C focused engineering brief (2026-10-31)

**Milestone:** S0-A integrated via PR #5 (`6aaafd5`); S0-B integrated via PR #6 (`a911168a`) under explicit restricted security exception in §24. Founder asked to continue project work after archiving conversation context (`CONV-20261031-26`). **No new S0-C coding permission follows automatically.**

**Next engineering-planning request — S0-C: Guest Sessions & Ownership.** Engineering Lead should prepare a concise git-readable S0-C implementation brief under existing `work/task-15/`, anchored in TASK §10 (guest token, server-side ownership and consent boundary), S0-B accepted schema/contracts and existing native local stack. Specify bounded endpoints/cookie issuance/rotation/revocation, hash-only token persistence, expiry and secure cookie attributes, CSRF/Origin controls, ownership guard for private journey/consent/attempt/evidence API resources, same-device restore boundary and negative cross-guest/session tests. Distinguish C runtime ownership behavior from later D fixture flow, E consent grants, F worker/idempotency, G restore UX and H complete E2E. No unapproved cross-device bearer transfer, real vendors, production infra, public exposure, or full account registration.

**Critical gates:** S0-B schema migrations were tested on disposable CI PostgreSQL but have **not** been applied to persistent local `skillbot_s0_dev`; Engineering Lead must explicitly identify the minimum safe prerequisite migration and required non-superuser privileges, including exact proposed DDL and target, for a separate Founder decision before any local schema mutation. Do not silently reuse CI-only destructive down/up runner against existing DB. Retain stop/re-triage gates for the unresolved 2 critical/12 moderate dev-tool vulnerabilities and Product Lead exception expiry on 2026-11-07 23:59 Europe/Chisinau; untrusted input/secrets/network exposure are not covered.

**Risk-first:** preliminary S0-C risk **high/critical** (authentication/ownership and data isolation), candidate Codex subscription `gpt-6.1-sol` High or Extra High subject to live Harness availability. Engineering Lead writes technical brief and tests, Product Lead independently chooses exact supported model/reasoning, Engineer performs independent code review and Solution Architect performs targeted security/trust-boundary review as necessary. No execution assignment finalization, Harness dispatch, DB DDL, new paid resources, PR or merge authorized by this request alone.


## 26. Product Lead S0-C Engineering Brief disposition (2026-10-31)

**Decision: ACCEPT S0-C ENGINEERING BRIEF FOR CONTROLLED PRE-IMPLEMENTATION REVIEW; CODING AND LOCAL PERSISTENT DDL HOLD.** Engineering Lead's `work/task-15/S0-C_IMPLEMENTATION_BRIEF.md` correctly bounds C1 guest session lifecycle, C2 server-side ownership/Origin/CSRF guards and C3 minimal versioned session endpoints. Existing S0-B schema/contracts are reused; no D–H feature routes/behavior, public or cross-device transfer, third-party service, production deploy or full account registration. Any new schema migration must be justified separately.

**Risk-first model assignment for proposed C execution:** executor local DeepSeek Harness, Founder manually starts a **new session**; provider Codex subscription, candidate catalog ID `gpt-6.1-sol`, **High reasoning**, risk **high/critical** (session/auth/ownership isolation). Confirm exact provider/model/setting in Harness at dispatch; if unavailable, stop and seek Product Lead reassignment, not silent substitution. Independent Engineering Lead code/negative-tests review and focused Solution Architect trust-boundary review are required; escalate to Extra High only if specific complexity warrants it, not automatically.

**First review gate before C coding:** prepare a compact `S0-C` session/CSRF/ownership threat/endpoint matrix, reviewed by Engineering Lead and Solution Architect. Explicitly resolve bootstrap session-creation abuse controls, trusted Origin and same-origin proxy/cookie behavior, CSRF token issuance and rotate/revoke concurrency, no identity exposure or unsafely authenticated fixture endpoints. Use minimum viable technical design rather than an unrelated research sprint.

**Hard PostgreSQL gate:** S0-B migrations have **not** been applied to persistent local `skillbot_s0_dev`. Founder has **not** authorized `001_s0.up.sql` or any local CREATE/GRANT/REVOKE, new migrator role, access-policy changes or destructive down. Before seeking permission, Engineering Lead/Harness must furnish a read-only preflight and precise SQL/roles/schema/ownership/privilege plan; a CI-disposable-only implementation may be separately authorized while local DB DDL remains on HOLD. Do not circumvent CI-only runner safety guards.

**Security caveat:** S0-B residual test/lint vulnerabilities (2 critical/12 moderate) remain unresolved; time-bounded localhost/trusted-input exception expires **2026-11-07 23:59 Europe/Chisinau**. Auth/session test coverage must use synthetic ephemeral secrets and disposable CI only until targeted security re-triage approves any wider exposure; do not imply security exception covers persistent or secret-bearing CI.

**Next Founder gate:** authorize *bounded S0-C pre-code matrix work only* before Harness starts; then request independent specialist review, Product Lead code-dispatch, and separately exact persistent DDL approval. This section does not itself authorize S0-C coding, DB mutation, PR merge, or S0-D.


## 27. Product Lead S0-C threat-matrix acceptance and brief reconciliation (2026-11-05)

**Decision: S0-C PRE-CODE SECURITY MATRIX ACCEPTED at exact Draft PR #7 HEAD `b3b397b2aa3e80b7426e6f15ede75a91d852c467`, for design only.** Independent Solution Architect review #5790031144: DOCUMENTARY MATRIX PASS; Engineering Lead review #5790040979: PRE-CODE MATRIX TECHNICAL PASS. Both verified resolution of C-01 stale `/current` 401 clearing race, C-02 limited disposable CI owner-probe proof (no assumption of future D–G runtime grants), and bounded disposable-only bootstrap budgets/429 with additive C error schemas. No runtime/security tests were executed for this document-only PR; `[skip ci]` is **not** CI PASS.

**Canonical brief reconciliation APPROVED:** Product Lead adopts the identical correction recommended by both reviewers and updated `work/task-15/S0-C_IMPLEMENTATION_BRIEF.md` on `main` in commit `75443ae9dd6db96496157b6c935950d6d4034c6d`: expired/revoked cookies are rejected server-side; `GET /guest-sessions/current` 401 and stale/invalid lifecycle responses never send `Set-Cookie` (including deletion). Only successful authenticated DELETE after committed revocation clears cookie; no-cookie DELETE 204 has no `Set-Cookie`. Browser late success response/lost-continuity limitations and negative tests remain as in matrix. No unapproved feature scope or schema change.

**Remaining independent gates:** PR #7 remains Draft and unmerged pending separate Founder decision on document integration. Matrix/brief design acceptance does **not** authorize S0-C C1–C3 coding, persistent local `skillbot_s0_dev` migration, new role/grants, D–H, deployment, public/network-exposed service, paid resources or risk-exception extension. The residual dev/test/toolchain advisories (2 critical, 12 moderate as last evidenced) remain open. Isolated local trusted-input test exception expires **2026-11-07 23:59 Europe/Chisinau**; prior to coding, Product Lead must re-triage relevant S0-C test surfaces/permissions and either remediate or approve a new explicit bounded policy. Founder must separately authorize a bounded C coding dispatch and precise persistent DDL operations if proposed. CI-disposable-only code, if later authorized, cannot imply approval for local persistent schema mutation.


## 28. Founder go-ahead — staged S0-C execution routing, security-first gate (2026-11-05)

**Founder direction:** proceed preparing the S0-C implementation workflow, strictly following the existing Document Workflow, Model Assignment, Engineering Lead / Solution Architect review, separate model assignments and no silent local DB permissions. **Product Lead disposition: phased plan approved; code dispatch waits for the security gate below.** Accepted architecture: S0-C brief reconciled on main (`75443ae9`), security threat matrix integrated by PR #7 (`3600b0e8ec5cada11e072732aae82b4398edb68b`). S0-A/S0-B accepted; S0-C C1–C3 are NOT yet implemented.

### Gate C0 — engineering security readiness and DB plan (NO LOCAL DDL, NO C1–C3 CODE)

**Engineering Lead owns a bounded readiness addendum**, not a separate research task or new task ID. Produce `work/task-15/S0-C_EXECUTION_READINESS.md` on a small documentation-only feature branch / Draft PR (or attach the reviewable addendum to the planned S0-C feature PR before code) addressing:

1. **Exact 2026-11-05 S0-C security disposition:** independently re-audit current package lock and affected Vitest/Tinypool/mocker/minimatch dev-tool dependencies; identify compatible safe repairs where possible without forced cross-major changes, and verify risk of running test code with synthetic ephemeral credentials, GitHub CI permissions and disposable DB. Prior 2026-11-07 23:59 Europe/Chisinau exception is still active but expires; it does **not** extend automatically. Provide a decision-ready remediation / narrowly time-bounded alternative with stop triggers. Product Lead explicitly accepts/rejects any extension or dependency changes before security-sensitive coding/CI; no automatic `npm audit fix --force`.
2. **Exact local PostgreSQL preflight/forward-only plan:** read-only diagnostics proposal for native PostgreSQL 17 `127.0.0.1:5432`, `skillbot_s0_dev`, exact unchanged S0-B `001_s0.up.sql`, history bootstrap, schema object inventory/collisions, migrator/runtime roles and precise `CONNECT`/`CREATE`/`USAGE`/`SELECT,INSERT,UPDATE` grant statements with ownership impact and rollback behavior. **No local connection/preflight execution or persistent DDL/grants without a separate Founder authorization**; provide exact proposed commands and privileges for that decision. Disposable CI DB is separate.
3. **Minimal implementation segmentation / review checkpoints:** C1 session + token/cookie atomic lifecycle, C2 owner-policy/CSRF/Origin/default-deny and test-only probes, C3 four scoped endpoints/additive Zod contracts/Web same-origin proxy and acceptance tests. Reuse accepted matrix and brief; plan no new migration, dependencies, real integrations or routes outside C. Confirm negative tests incl delayed `current` 401 has no Set-Cookie, concurrent rotate/revoke, bootstrap bounded wait/429 and two-guest owner checks. No `S0-D–H` behaviors.

**Targeted Solution Architect consultation:** confirm C0 trust/security stop-gates and any material change to approved authentication boundary; Security Threat Matrix design PASS already obtained, so do not require an unnecessary repeat full design review if unchanged.

### Risk-first model assignments (planned gated implementation)

| Bounded unit | Executor / provider / exact model and reasoning | Risk | Independent review and release |
| --- | --- | --- | --- |
| C0 readiness addendum, audit/DB privilege proposal | Engineering Lead in its separate specialist chat (no Harness needed for document drafting). Any **local audit/diagnostic** later dispatched to Harness: Codex subscription `gpt-6.1-sol` **High** for security/permissions analysis, only after explicit scoped permission, no DDL | high | Product Lead security disposition; Architect consult only if trust boundaries change |
| C1 guest session token lifecycle, storage, cookies, concurrency | DeepSeek Harness; Codex subscription `gpt-6.1-sol` **High** | high | Engineering Lead negative code/CI review; Architect targeted auth boundary review |
| C2 owner-authorization, Origin/CSRF, cross-guest isolation | DeepSeek Harness; Codex subscription `gpt-6.1-sol` **High** (escalate Extra High only for evidenced blocker) | high/critical | Independent Engineering Lead + Solution Architect security review, T01–T10 targeted |
| C3 API handlers, additive contracts and same-origin proxy | DeepSeek Harness; Codex subscription `gpt-6.1-sol` **High** for auth-bearing routes/headers; **do not downgrade security-sensitive endpoint wiring** | high | Independent Engineering Lead + targeted Architect; HTTP/contract regression/CSRF tests |
| Isolated non-security documentation/runbook changes **only after C1–C3 correctness** | DeepSeek Harness; **DeepSeek API / DeepSeek V4.1 Flash / Low or High only if exact profile supports it**; verify actual configured ID/setting, otherwise Codex `gpt-6.1-sol` Medium after explicit Product Lead reassignment | low | Engineering Lead docs verification, no auth/SQL edits |

**Routing policy:** split by blast radius, not per-file model churn. Do not assign a cheaper model to security regressions or unreviewed owner/CSRF code. Avoid simultaneous edits to overlapping C1–C3 files; one clear feature branch and Draft PR with reviewable checkpoint commits. Founder manually starts the Harness session using only a short `AGENTS.md` + TASK pointer when Product Lead clears the C0 gate; no new tool/IDE requirement or automatic multi-agent dispatch. Actual supported provider/model/reasoning is verified in Harness; if unavailable, pause and request Product Lead reassignment. Existing Dropbox `/SkillBot/work/task-15/` is evidence Working Space, Product Lead handles connector retention.

**Hard holds:** This §28 authorizes engineering **readiness planning** and review only. No persistent local `skillbot_s0_dev` SQL/schema/role/GRANT/REVOKE, no pretending `DISPOSABLE_CI` runner is local, no secret-bearing/public CI, no deployment, no S0-D–H, no merge, no autonomous C1–C3 code execution before Product Lead's recorded C0 security decision and precise bounded coding dispatch. Founder must explicitly approve target/operations before any local DDL. Expiry of S0-B exception on **2026-11-07 23:59 Europe/Chisinau** is a STOP/re-triage event, not a silent renewal.


## 29. Product Lead disposition of C0 Engineering Readiness PR #8 (2026-11-05)

**C0 PLANNING ACCEPT / SECURITY EVIDENCE AND DISPOSITION HOLD.** Read full `S0-C_EXECUTION_READINESS.md` on Draft PR #8, exact HEAD `3cfd25fddfa54528e97d28f81f9a4aae4f9e6701`. The document is accepted as a bounded decision-ready *proposal* for C1–C3, dependency risk options and PostgreSQL least-privilege/forward-only procedures. It reports no new executed `npm audit`, test, local PostgreSQL connection or permission checks; `[skip ci]` is not QA PASS. PR #8 stays Draft and unmerged until separate Founder integration approval.

**Immediate risk gate:** verify actual current lockfile vulnerability results via narrowly scoped, non-mutating `npm audit` full/production with exit statuses and `npm ls` chain evidence, then independently assess remediations versus time-bounded local trusted-synthetic-only test exception. Existing S0-B 2 critical + 12 moderate figures are historical; upstream changed advisory ranges must be validated, not counted as a current clean audit. Old isolated-only exception expires **2026-11-07 23:59 Europe/Chisinau**, with no implicit renewal. Product Lead decides remediation scope / any new exception after evidence and Engineering Lead review.

**Model routing for potential narrow audit:** DeepSeek Harness, Codex subscription `gpt-6.1-sol` High, risk high (dependency/toolchain security); actual model/reasoning confirmed by Founder in Harness. **Execution not authorized by this §29 alone:** Founder manually launches only after scoped instruction/approval, no C1–C3 code, package installs/upgrades, application scripts, live tokens, Docker/DB or external exposure. Any chosen toolchain remediation requires its own reviewed scope and model assignment. Subsequent C1–C3 keep High/critical Codex assignment and independent Engineering Lead / targeted Solution Architect checks per §28.

**Persistent DB stays HOLD:** Before read-only localhost PostgreSQL preflight, exact Founder authorization is needed; before `001_s0.up.sql`, roles, grant/revoke or session mutations, a separate precise Founder approval is needed. No CI-runner environment spoofing, no down migrations, no undocumented role creation. Product Lead PR #8 comment `6666403751` records scope and review outcome.


## 30. Founder authorizes bounded S0-C C0 dependency audit (2026-11-05)

**Founder approval:** explicitly authorized the narrow read-only dependency security check requested in §29 ("давай"). This is **not** S0-C coding permission, package upgrade/installation permission, local PostgreSQL preflight/DDL approval, CI execution authorization or PR #8 merge authority.

**Assignment (Risk-first):** DeepSeek Harness coding agent, **Codex subscription / `gpt-6.1-sol` / High** (verify supported live profile in Harness; if unavailable stop, no silent fallback); security risk **high**. Engineering Lead independently reviews audit evidence; Product Lead decides remediation or separately documented risk exception. Founder manually launches Harness.

**Exact bounded execution scope:** Safely synchronize/read current GitHub `main` without destroying checkout changes; read root `AGENTS.md`, TASK README §§28–30, `S0-C_EXECUTION_READINESS.md` at PR #8 exact HEAD `3cfd25fddfa54528e97d28f81f9a4aae4f9e6701`, `package.json`, `package-lock.json`, security policy and CI job. Run only non-installing read-only audit commands from the repository against current committed lockfile: `npm.cmd audit --json`, `npm.cmd audit --omit=dev --json`, and package dependency tree inspection via `npm.cmd ls ... --all` when an existing node_modules tree is available. Record actual exit codes; do not infer PASS from output JSON alone. If dependencies are not installed, use lockfile inspection / `npm audit` and explicitly mark `npm ls` unavailable; **do not run `npm ci` or `npm install`**. Note audit needs npm registry connectivity; no auth tokens/paid services. No unit/build scripts, package changes, overrides or `audit fix`.

**Evidence:** commit SHA/lockfile SHA, current full/production advisory counts, IDs, patched ranges and exact transitive dependency chains, observed runtime exposure versus conditional assumptions, compatible non-forced remediation options versus strictly time-bounded isolated synthetic-only exception with clear stop triggers. Store sanitized report `work/task-15/S0-C_DEPENDENCY_AUDIT.md` on a dedicated documentation-only branch and Draft PR, **without editing PR #8**. Include commands, output exit status and classification; no binary/raw secrets or sensitive CI outputs in Git. Temporary local audit JSON may be saved under ignored `test-results/`; Product Lead owns Dropbox retention, and Harness should not claim Dropbox upload.

**Hard restrictions:** no `npm ci/install/update/audit fix`, app code/SQL changes, tests, CI workflows, services, PostgreSQL queries or role/grant changes, shell security/environment modifications, external deployments, PR merge, untrusted PR script execution, or S0-C C1–C3 implementation. Audit may use read-only network to npm advisory registry only. Existing S0-B exception expires 2026-11-07 23:59 Europe/Chisinau and is not renewed here. STOP and report if read-only audit requires prohibited actions or a provider/model mismatch.


## 31. Product Lead C0 audit acceptance and controlled remediation decision (2026-11-05)

**PR #9 documentary audit accepted** on exact reviewed HEAD `898ff47c0589aa446e9e9a6f044927efa5682bd1`; Engineering Lead independent review #5790478997 verdict **PASS audit report/risk analysis only**, not security remediation or runtime PASS. Fresh Harness-reported `npm audit --json` exit1 = **2 critical / 8 moderate**, 10 affected dev entries / 5 distinct advisories; `npm audit --omit=dev --json` exit0 = **0 known production findings**. Raw captures currently remain local to Harness and are not independently verified/archived by Product Lead. Current minimatch advisory narrowing explains prior 14→10 without code/package changes. PR #9 remains Draft and unmerged.

**Selected remediation path, NOT execution permission:** bounded **T1** separate toolchain-only compatibility migration from Vitest 3.2.7 to exact candidate **Vitest 4.1.12** for API/Web with fresh exact lockfile, complete dependency tree, full/prod audit, all 42 existing baseline tests, lint/typecheck/build and controlled disposable CI PostgreSQL17 integration; verify absence of Tinypool1/mocker3 vulnerable chains, no new critical/high, no surprise lifecycle/test/CI token/fixture exposure. GitHub branch/Draft PR and Engineering Lead independent review; no C1–C3 auth code or persistent local PostgreSQL. **T1 needs distinct Founder approval for installing/updating packages and running test/CI code and a bounded Product Lead security disposition identifying safe isolated environment.** Do not assume synthetic data isolates Founder's credential-bearing workstation. Risk-first model candidate: DeepSeek Harness, Codex subscription `gpt-6.1-sol` **High**, high-risk tooling security; verify exact Harness setting at dispatch and do not downgrade silently.

**T2 separate unit:** research/compatible resolution of residual TypeScript-ESLint8 → minimatch10 advisory; no forced minimatch11 overrides, unsafe TS-ESLint downgrade or uncontrolled package churn. Exact DeepSeek API model/reasoning assigned after verifying available model/profiles under `MODEL_ASSIGNMENT_POLICY.md`; Engineering Lead reviews. No premature T2 code execution or model claims. Vitest migration does **not** fix the separate lint moderate finding.

**Hard holds and expiry:** Prior S0-B narrow exception still ends **2026-11-07 23:59 Europe/Chisinau**, with no automatic extension. Until explicit T1 Founder execution authorization, no `npm install/ci`, test/CI execution, or package edits. C1–C3 guest/auth implementation, persistent `skillbot_s0_dev` read-only preflight/DDL/roles/grants, S0-D+, PR merge, public deployment or external secret-bearing tooling remain HOLD. PR #9 Product Lead comment #6666738816 records the decision and Engineering Lead review.

## 32. Founder authorizes bounded T1 toolchain remediation; shift to vertical MVP progress (2026-11-05)

**Founder authorization:** "да т1 разрешаю" — authorize scoped T1 dependency edits and verified tests **subject to validating a safe execution environment first**. No authorization to expand this into C1–C3 auth/ownership code, local persistent PostgreSQL preflight/DDL/grants, deployment or PR merge.

**Product Lead execution assignment:** local DeepSeek Harness, **Codex Subscription / `gpt-6.1-sol` / High**, risk high (critical test-worker dependencies), confirm actual active provider/model/reasoning before starting and STOP without silent fallback. One branch and Draft PR **for T1 only** from current `main`, separate from documentary Draft PRs #8 and #9. Engineering Lead independent security+compatibility review. Solution Architect consulted only if runtime/security trust boundary changes; no new general architecture phase.

**T1 bounded deliverables:** assess safe test environment and CI trust before running package scripts/worker tests (Founder's credential-bearing Windows workstation is not isolated merely because test data are synthetic). Work with trusted reviewed source, prevent real credentials/persistent DB/service exposure; if isolation/provenance or CI permissions cannot be established, STOP before installing/executing code and report blocker rather than improvising a sandbox. Update API and Web Vitest from 3.2.7 to **exact candidate 4.1.12** with coherent lockfile and necessary minimally scoped config/test compatibility changes only. Avoid forced `tinypool@2` or `@vitest/mocker@4` child overrides, Nest/Multer changes, TypeScript-ESLint/minimatch churn and application auth code. If Vitest4.1.12 incompatible, report evidence and STOP for reassignment rather than silently switch to5. Run exact-head full/prod npm audits with exit codes, dependency graph to prove vulnerable Tinypool/mocker paths eliminated or not, all baseline42 tests, lint/typecheck/build and authorized disposable PostgreSQL17 CI only when environment/permissions verified; zero production advisories required, remaining lint moderate tracked separately as T2 (no declaration of full-audit zero absent proof). Report all observed PASS/FAIL/BLOCKED on exact SHA; no secrets in output. Local `skillbot_s0_dev` never touched and CI-only runner guard never bypassed. Push branch/Draft PR for independent Engineering Lead review. No merge or self-acceptance.

**Product velocity commitment:** After T1's independent review and essential risk gates, prioritize **S0-C C1–C3 executable guest/session/ownership code**, followed by the smallest real usable vertical MVP slice, not more standalone governance reports. Existing approved governance/independent reviews continue, but avoid needless repeat review cycles on unchanged designs. T2 nested TypeScript-ESLint/minimatch is an independent bounded residual toolchain matter and should not automatically stall all application work if explicitly risk-disposed. Founder separately approves persistent DB changes and major integration gates. Existing S0-B exception expires 2026-11-07 23:59 Europe/Chisinau and is **not renewed** by this T1 approval.


## 33. T1 safety gate STOP and proposed GitHub-hosted isolation path (2026-11-05)

**Observed Harness STOP:** T1 did not start. The regular Founder Windows host has a local `.env` and Git Credential Manager; no defensible boundary separating dependency installation/test workers from host credentials and persistent services was verified. No package edits, installs, tests, CI jobs, PostgreSQL work, branch/PR or merge occurred. This STOP is compliant with §32; do not waive it.

**Product Lead proposed minimal unblock — pending explicit Founder approval to modify CI:** Do not run `npm ci` or Vitest tests on Founder's workstation. Keep Harness as a source editor only; use **GitHub-hosted ephemeral `ubuntu-latest` jobs** for installation/tests and disposable PostgreSQL17. Before enabling executable dependency steps on a T1 branch, independently review and minimally harden its GitHub Actions trust boundary: repository-controlled trusted branch only / no automatic execution of untrusted fork PR code, `permissions: {contents: read}` or lower where feasible, checkout `persist-credentials: false`, no persistent/vendor secrets, no persistent DB network access, bounded runner/network access, review `npm ci` lifecycle-script exposure, do not treat GitHub's ephemeral token or fixture PostgreSQL password as nonexistent. No self-hosted runners, no local DB and no untrusted remote mocker/browser service. Source editing or publishing a PR is not evidence these conditions hold; independently inspect resulting workflow before running. If the conditions cannot be met, STOP.

**Proposed sequence after Founder approval:** (a) targeted CI-only safety hardening and Engineering Lead review, (b) toolchain-only T1 source and lockfile modifications **without local installs/tests**, (c) GitHub-hosted CI execution on reviewed exact commit, (d) audit/tree/test evidence and independent Engineering Lead code/test/security review, (e) Product Lead disposition and separate Founder merge decision. Candidate Vitest `4.1.12`, executor DeepSeek Harness / Codex subscription `gpt-6.1-sol` High unchanged, with no silent fallback. Never silently broaden T1 to C1–C3 or TypeScript-ESLint/minimatch. Current PRs #8 and #9 remain unchanged; no T1 PR exists yet.

**Permission gate:** prior Founder T1 authorization was explicitly conditional on the environment gate, not approval to weaken or reconfigure CI arbitrarily. A dedicated authorization to make minimally scoped CI hardening changes and run GitHub-hosted tests is requested. Existing S0-B security exception ends **2026-11-07 23:59 Europe/Chisinau** and is not extended.


## 34. Product Lead correction — resume product implementation, preserve security acceptance gates (2026-11-05)

**Founder direction:** move to actual SkillBot application implementation, challenge unnecessary preparatory work, do not omit genuinely critical security tests. **Product Lead decision:** T1 Vitest migration and T2 lint advisory work are no longer sequential blockers to **authoring** S0-C application code; they remain tracked unresolved security/test-execution risks. Previous §33 T1 safety STOP applies to local package installs and test worker execution on Founder's credential-bearing Windows host, **not to writing/reviewing source code**.

**Bounded C1 coding dispatch authorized by Founder direction:** implement only guest-session **C1** in the existing NestJS API using accepted S0-C brief and threat matrix. Explicit implementation scope: secure 256-bit CSPRNG opaque token generation, digest-only persistence adapter against existing guest_sessions schema, active/expired/revoked session resolution, immutable absolute test TTL, conditional atomic rotate/revoke, secure loopback/HTTPS cookie policy, no secret leakage; unit/negative test source may be written but **must not be reported PASS without execution**. C2 Origin/CSRF/ownership and C3 routes/proxy remain separate next checkpoints, not silently bundled. Avoid exposing incomplete session flows via public API endpoints. Keep source changes on new feature branch and Draft PR with exact SHA, evidence and review request; no merge or production deployment.

**Risk-first assignment for C1:** Executor local DeepSeek Harness; provider **Codex Subscription**; exact model **`gpt-6.1-sol`**; reasoning **High**; risk **high/critical**; independent Engineering Lead implementation/security review, targeted Solution Architect auth-boundary review at C1/C2 checkpoint. Founder selects actual available profile and manually launches. No silent fallback/model switch. Scope and acceptance criteria in `S0-C_IMPLEMENTATION_BRIEF.md` and `S0-C_SECURITY_THREAT_MATRIX.md` stay authoritative.

**Execution / data holds:** local Windows host with `.env` / Git Credential Manager is not independently validated for running affected Vitest3/Tinypool workers; do not run npm installs, test workers, build hooks or migrations there under this dispatch. Existing GitHub CI is not automatically cleared for unreviewed T1/S0-C code; any new test execution requires a concrete reviewed execution trust boundary and permission, but **do not invent an extra design/report phase for authoring C1**. Source-only static review and ordinary Git operations are allowed without reading secrets. Persistent local `skillbot_s0_dev` read-only preflight, DDL, roles/grants and live DB data remain **HOLD** until distinct exact Founder approval. CI-disposable testing where safely authorized is separate; never spoof CI migration flags.

**Acceptance policy:** C1 source drafted ≠ tested/accepted. Before acceptance, Engineering Lead independently checks critical negative tests (token secrecy, owner stability, expiry, one-winner rotate/revoke, no resurrection, cookie policy); Solution Architect consulted on changed trust boundaries. C2 ownership/Origin/CSRF and C3 endpoints may be dispatched only by new Product Lead checkpoint decisions, without repeating already accepted architecture. Before exposing auth endpoints, require executed negatives and fresh security disposition; production audit0 alone not sufficient. Previous restricted exception expiration **2026-11-07 23:59 Europe/Chisinau** is not extended. Preserve unresolved T1/T2 work and no false full-audit clean claim.

**Outcome priority:** deliver smallest executable end-to-end guest scenario and then product vertical slice; avoid unnecessary repeated research, model churn and ceremonial review loops while preserving high-impact guardrails.


## 35. Founder approval and Product Lead S0-D1 source-only scope (2026-11-07)

**Decision:** Founder approved moving forward with the **S0-D1 SOURCE-ONLY** work unit recommended by Engineering Lead in [PR #13 comment #6710014608](https://github.com/4aker/SkillBot/pull/13#issuecomment-6710014608) and accepted by Product Lead in [#6710035923](https://github.com/4aker/SkillBot/pull/13#issuecomment-6710035923). This is a narrow addition to existing TASK-00015, **not** approval of S0-D2–H, runtime tests, CI, new infrastructure, production integrations, or change to frozen BASE v1.0.0/DEC-019. Previous URL-only MVP instruction was revoked, and is not operative.

**Scope authorized for source editing:** an explicitly synthetic, deterministic **A (natural-language discovery intent) and B (known Skill identity/inert URL)** fixture resolver with equal status; typed, guest-owned **journey create/select** logic using the existing S0-B schema/contracts, existing C1/C2 identity/ownership/Origin/CSRF boundaries, and an optional narrow Web entry/selection presentation that does not claim live functionality. Include negative test **source** for identity/owner isolation, ambiguity/invalid input, request/DB failures, and non-execution of the B URL. Do not read/execute the supplied remote URL, contact a vendor, install a Skill, assert genuine compatibility or verification, or return a fixture as a real discovered Skill. Source and tests remain disconnected from production \`AppModule\`; no public/private route registration that exposes unverified functionality.

**Existing implementation ancestry:** base D1 authoring on exactly C3 commit \`901b43e06d0322140f49dd233548b8330e1917f6\` via new \`product/task-15-s0d1\` branch (not matching legacy \`feature/**\` CI push trigger), with subsequent commits on that branch and a later **Draft PR targeting \`feature/task-15-s0c3-session-transport\`** only after confirming it will not trigger the \`pull_request: main\` workflow. Existing C1–C3 PRs remain Draft. Neither merge nor run is authorized. Preserve uncommitted local work; never reset/clean it.

**Source-of-truth correction:** the original root \`AGENTS.md\` literal "S0-A only" and "S0-A coding blocked" statements are superseded **only** for this explicit D1 source-only stage. The corrected root \`AGENTS.md\` is committed on the D1 branch; read that branch's current TASK/AGENTS before writing D1 code. Other governance and security requirements remain unchanged. Product Lead still owns scope and model assignment; Engineering Lead owns technical plan and independent source review; Solution Architect is consulted only if D1 changes approved architecture/trust boundaries. The already approved S0 fixture/architecture review is sufficient for disconnected D1.

**UI-tooling instruction from Founder:** DeepSeek Harness has installed \`frontend-design\` (UI/UX) and **Playwright MCP** (browser interaction/screenshots). For D1 **UI source authoring**, executor should use \`frontend-design\` when designing the thin, real React A/B entry/selection presentation; avoid replacing functional requirements with arbitrary visual mockups. **Playwright MCP is not authorized for the current source-only checkpoint**, because it requires launching/connecting to a running app and executing browser-driven code. If a later UI acceptance checkpoint permits a safe isolated app runtime, use Playwright MCP to check keyboard accessibility, form states, responsiveness and screenshot evidence; document environment, scope and tests, without real credentials or untrusted live Skill execution. Tools are aids, not proof of successful runtime verification before tests actually run. No new plugin installation or permission expansion is authorized.

**Execution and safety HOLD:** No \`npm install/ci/update\`, Node/Vitest/build/test commands, running app/browser through MCP, CI/workflow dispatch/rerun, persistent local DB preflight/DDL/grants/queries, secret access, third-party requests, production route wiring, merge or deployment. Prepare source/test files only; all executable checks must be recorded \`NOT RUN / NOT AUTHORIZED\`. Historic full npm audit 2 critical/8 moderate and C123-QA-02 remain unresolved; the time-limited security exception ends **2026-11-07 23:59 Europe/Chisinau**, with no renewal. No inference of runtime PASS or security acceptance.

**Delivery:** English handoff with exact source SHA, changed files, clear distinction between fixture source and live user value, boundaries, unrun checks, and Draft PR link if safe to create. Independent Engineering Lead source/security review on exact SHA; Product Lead product acceptance afterward. No technical/architectural scope change without escalation and relevant review. Founder explicitly selected Codex Subscription / \`gpt-6.1-sol\` / High as the prior C-series executor setting; **Product Lead confirms this as the D1 assignment candidate**, Founder selects supported provider/model/reasoning in the Harness interface. STOP if not available; no silent fallback.

**Status:** \`S0-D1 SOURCE AUTHORING AUTHORIZED / EXECUTION NOT AUTHORIZED / REVIEW REQUIRED / NO MERGE\`.
