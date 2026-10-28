# TASK-00014 — Technical Implementation Plan for SkillBot BASE v1.0.0

**ID:** `00014`  
**Status:** `review` — Architect and Engineering Lead reports received and Product Lead reviewed; awaiting Founder material decisions  
**Requested by:** Founder / Product Owner  
**Coordinated by:** Product Lead  
**Technical owners:** Solution Architect (architecture and options); Engineering Lead (implementation plan and engineering execution strategy)  
**Date:** 2026-10-28  
**Canonical source:** GitHub `4aker/SkillBot` main  
**Working Space:** Dropbox `/SkillBot/work/task-14/` when needed.

## 1. Objective and source decision

Founder instructed the Product Lead to move to **technical planning rather than another research cycle**. Product Lead turns Founder ideas and approved BASE into technical specification and task handoffs, coordinates agents and reviews results; Founder retains substantive decision rights. Build **one evolving production-grade Web-first product** for ordinary AI users without mandatory Git/terminal, preserving equal A Discovery / B Known Skill and C Efficiency, all frozen BASE v1.0.0 F1–F7.

Accepted basis: `work/task-13/RESULT-v1.md` (four full Dropbox task-13 reports); `work/task-9/README.md`, `work/task-10/RESULT-v1.md`, `work/task-11/RESULT-v1.md`, `work/task-12/RESULT-v1.md`, `work/task-8/RESULT-v2.md`. Do not repeat generic feasibility research; resolve implementation-specific unknowns through bounded development QA when permitted.

## 2. Mandatory context refresh

Read actual current source content (not filenames/memory): your agent role, `project-docs/governance/CONTEXT_RECOVERY_PROTOCOL.md`, `DOCUMENT_WORKFLOW_PROTOCOL.md`, `project-docs/product/PRODUCT_VISION.md`, `SKILLBOT_DECISIONS_CLEAN.md`, `SKILLBOT_FUNCTIONAL_BASE.md`, frozen `functions-version/SKILLBOT_FUNCTIONAL_BASE_v1.0.0.md`, `PRODUCT_TEAM_WORKFLOW.md`, this task, task-13 RESULT and original full reports relevant to claims. Provide read receipt with exact blob SHA or commit, note unavailable evidence; do not mistake historical BASE v1.1.0 for approved version.

## 3. Solution Architect deliverable

Prepare **decision-ready minimal deployable architecture** for one evolving Web-first SaaS, not a speculative platform ecosystem: logical modules, interfaces, dependency directions, data/trust boundaries, consent, identity/guest lifecycle, content-safe F2, source normalization/search F1, platform capability matrix F3, routing and operation states F4, evidence F5, Workspace F6, adaptive input F7, secure return/recovery, observability and delivery/test environments.

Compare only technically material alternative architecture/stack choices and propose preferred option with rationale; identify explicit Founder approvals. Candidate initial source/target selection remains conditional; modular boundaries must let a real supported route be integrated during development. Avoid generic microservice/Harness proposals.

## 4. Engineering Lead deliverable

Convert architectural options and approved BASE into an **actionable implementation plan**: incremental vertical feature slices building the same deployable product; task dependencies, engineering acceptance tests, QA/security/reliability gates, source/legal/license policies applied to actual routes, evidence standards, rollback/unknown-outcome behavior, basic dev/test/release workflow, monitoring, relative effort and operating costs with assumptions. All F1–F7 are completion criteria, not necessarily delivered in first code commit.

Offer technically justified stack and delivery/tooling options; no calendar/budget fabrication, no code/deployment/external account mutations under this task. Implementations need later specific authorization, especially paid access and platform account writes. L1 Controlled Manual Routing unless Founder approves differently.

## 5. Working sequence and handoff

1. Solution Architect proposes concrete architecture alternatives and decision points.
2. Engineering Lead critiques technical choices and formulates implementable plan, reviewing Architect's draft; where useful, provide independent engineering constraints before architecture finalization.
3. Product Lead consolidates **one** technical specification and high-signal decision list for Founder; only actual major decisions go to Founder, not basic previously approved product premises.
4. After Founder approval of major technical choices and permissions, Engineering Lead breaks implementation into delivery tasks and supervises build/testing.

Full reports in Dropbox `/SkillBot/work/task-14/` (preserve originals); accepted compact result in GitHub `work/task-14/RESULT-vN.md` only after review.

## 6. Non-negotiable boundaries

No BASE edits, no unapproved first platform/source/stack/architecture, no premature roadmap/production claim, no vendor outreach or live tests solely to create reports, no remote write or user ZIP direct install, no unsupported claim of verified installation. Source/API license, permission and reliable evidence gates must be addressed at the actual relevant implementation step, not ignored. Separate chats do not receive GitHub tasks automatically: Product Lead must provide explicit targeted handoff.


## 7. Existing-engineering-reference evaluation (Founder idea, 28.10.2026)

**Product Lead instruction:** Founder proposed studying **Zoo Code** not as a fork, full SaaS foundation or mandatory dependency, but as an engineering reference to accelerate specific SkillBot functions. Evaluate narrowly within the current technical planning assignment, **not** as a new discovery track or BASE feature.

**Solution Architect (before closing own TASK-00014 handoff):** assess relevant documented/source-grounded Zoo Code mechanisms for F3/F4/F5 — tool execution, permissions/approval, operation lifecycle, installer-style task sequencing, result handling and recovery. For each: (a) precise SkillBot problem it solves, (b) usable concept/pattern vs separable reusable component, (c) dependency on VS Code, local filesystem/terminal or autonomous agent, (d) security and external SaaS platform-permission limitations, (e) build/maintain trade-off against implementing a small native module. Give a **clear adopt/adapt/reject** recommendation; cite inspected source files or clearly mark unverified. Do **not** assume that a local IDE agent can write to consumers' third-party AI accounts. Reference project: https://github.com/Zoo-Code-Org/Zoo-Code (independently verify current repository and license at evaluation time).

**Engineering Lead (after receiving Architect's report):** validate practical reuse estimates, integration and maintenance costs, licensing obligations and QA implications; accept only demonstrably useful concepts/components. No new autonomous Harness, arbitrary shell execution in cloud, new agent role, vendor writes or development under this planning task.

**Founder principle:** ask which concrete SkillBot problem an existing technology can solve faster and better; never reframe this as “convert Zoo Code into SkillBot”. Original technical plan stays primary; report this as a compact subsection or small annex, not a separate full research program. This idea is a technical hypothesis pending Architect + Engineering Lead evaluation; no product/stack choice is approved.


## 8. Founder decision — Zoo Code comparison deferred to implementation (2026-10-28)

Founder decided **not to run Zoo Code experiments now**, including using Zoo Code as an AI coding tool for SkillBot development. Architect's documentary annex remains a technical reference, not approval of Zoo Code as a dependency or adoption of its runtime.

When an actual F3/F4/F5 component enters approved implementation, Engineering Lead may scope a **controlled, comparable proof** if Architect identifies a *specific* reusable Zoo Code mechanism with plausible value: (A) a bounded implementation using the justified Zoo Code component/pattern where technically viable and license-checked; (B) a small SkillBot-native implementation of the same contract. Compare identical use cases and acceptance tests, security, integration/maintenance cost, correctness, dependency surface and permitted deployment context. If the Zoo Code option is not independently separable, not lawful, or not technically viable, do **not** fabricate a direct-code comparison; explain this and compare an adapted pattern against native implementation only when informative. No automatic two full production versions, no new experiment until the relevant implementation stage and applicable approval.

Product Lead evaluates findings with Solution Architect and Engineering Lead, recommends a solution; Founder decides material architectural or budget changes. Do not change BASE v1.0.0, approved scope, or announce adoption before results.


## 9. Product Lead review of main Solution Architect report (2026-10-28)

**Received and fully read:** `/SkillBot/work/task-14/TASK_00014_SOLUTION_ARCHITECT_TECHNICAL_ARCHITECTURE.md`, main solution-architecture proposal dated 2026-10-28; Zoo Code annex remains separate and preserved.

**Decision:** ACCEPT FOR ENGINEERING REVIEW, **not** Founder approval of proposed stack, first target, sources, deployment or budgets. The architecture covers F1–F7, recommends Web-first TypeScript modular monolith, PostgreSQL transactional operation/evidence records, bounded worker and isolated read-only ZIP/URL inspection, vendor/source adapters, explicit consent and honest evidence qualification. No implementation or first-route proof is claimed.

**Engineering Lead focus before Founder decision:**
1. Challenge Next.js + separate NestJS against a simpler strictly modular Next.js full-stack alternative; quantify maintenance/deployment and worker implications.
2. Preserve actual isolation for untrusted content; right-size sandbox/worker, egress policy, resource controls and expense.
3. Deliver implementable vertical slices for full F1–F7 and a first gated end-to-end customer path; identify earliest useful engineering proof rather than additional generic feasibility reports.
4. Treat real permissible ≥2 Skills sources, per-artifact packaging rights, vendor target/surface/entitlement and installation evidence as critical release gates; avoid assuming Claude consumer native handoff constitutes independently confirmed install.
5. Provide concrete source/target decision options, quantified assumptions/relative effort, security/QA/observability and go/no-go checks, with Founder approval reserved for major architecture/stack/platform/budget choices.
6. Zoo Code deferred: no current experiments, tooling replacement or mandatory SDK; compare only if specific implementation-stage candidate is defensible.

Next: Engineering Lead receives TASK-00014 README + Architect main report + Zoo Code annex and produces `/SkillBot/work/task-14/TASK_00014_ENGINEERING_LEAD_IMPLEMENTATION_PLAN.md`. Do not mark TASK-00014 done pending engineering and Founder material decisions.


## 10. Product Lead review of Engineering Lead plan (2026-10-28)

**Received and fully reviewed** `/SkillBot/work/task-14/TASK_00014_ENGINEERING_LEAD_IMPLEMENTATION_PLAN.md` against Solution Architect main report and Zoo Code annex.

**Disposition:** ACCEPTED FOR FOUNDER MATERIAL DECISIONS, not approved stack/target/source/budget or implementation authorization. Both agents completed requested documentary planning deliverables. No fundamental design conflict. Product Lead recommends Engineering Lead's **strictly modular Next.js full-stack + TypeScript + PostgreSQL + durable worker/outbox + genuinely isolated read-only ZIP/URL inspection** as lean initial architecture over a separate NestJS API. Keep framework-independent application/domain ports and re-evaluate API extraction only with demonstrated need.

**Delivery decomposition:** engineer proposed S0–S8, preserving complete BASE F1–F7. First executable task proposal S0: guest A/B journey with persisted ownership, consent/evidence contracts, mock routes/native handoff, safe resume/idempotency, authorization negatives, DB migrations and CI; NO external vendor write. Estimated 120–242 engineer-days before 20–35% reserve, or 144–327 engineer-days scenario with reserve; planning-only estimates, not schedule or budget authorization.

**Material unresolved:** first actual allowed target+evidence threshold; two legitimately accessible distinct source strategies and per-Skill packaging rights; hosting region/retention/auth/privacy; cost/spend/security release thresholds. These need not all block starting a narrowly scoped mocked S0 once Founder approves architecture/stack and acceptable zero-vendor-write implementation envelope. Never claim production installation from a prepared package, click or self-report. Zoo Code experiments remain deferred.

**Next:** Founder decision on lean architecture/stack (and initial limited dev/infra envelope) -> Product Lead creates scoped S0 implementation task -> Engineering Lead executes per controlled workflow. Target/source/evidence decisions can be pursued as implementation-specific gated milestones before live integration; no additional general research loop. TASK-00014 remains `review` pending Founder material acceptance/compact result.


## 11. Product Lead change request — client/channel and continuation delta (2026-10-28)

**State: DISCUSSION-ALIGNED CONCEPT FOR TECHNICAL EVALUATION, not final Founder architecture/roadmap approval.** Founder and Product Lead discussed a shared backend/domain serving (a) useful browser discovery and lawful cloud connection routes, (b) a fully functional standalone Desktop client with consented local installation/management, initially comparing Claude Code and Codex, and (c) a later optional Telegram Bot/Mini App client; all with guest and authenticated modes where feasible. Browsing Skills by text/category/collections is the immediate landing experience, not compulsory onboarding or a proprietary marketplace. External Skills sources are ingested/normalized into a *rights-bounded metadata index* with TTL/provenance, not wholesale repackaged content. Full BASE F1–F7 remains unchanged.

**Core cross-channel requirement to evaluate:** `Continue on Another Device` for a chosen skill/journey without mandatory SkillBot account. Short-lived single-use handoff, code or deep link as appropriate, explicit destination claim and source-side confirmation where needed, least authority, rate-limits, expiration, anti-replay, and later consent before any local operation. Guest transfer is a single intent/selection, not global account sync. A Desktop may be offered only when needed for the selected route; native/cloud routes should not require it. Desktop must be capable of standalone discovery and user-guided local installation without visiting Web/Telegram. Shared backend and domain/contracts preferred, but local privileged executor requires a distinct trust boundary; avoid remote arbitrary shell.

**Working candidate sequence, NOT approved roadmap:** shared Web search/metadata discovery -> supported cloud connection for Claude consumer Web and eligible ChatGPT surfaces *only where real permissions and evidence permit* -> cross-device continuation -> standalone Desktop Claude Code/Codex -> optional Telegram Mini App. Experts must challenge ordering: early local integration proof may be safer/more decisive than hard-blocking on external cloud surfaces. Distinguish calendar delivery order from interfaces/domain contracts that must exist from initial S0. Do not assert personal ChatGPT consumer Skill upload or third-party write access. Re-estimate tasks and dependencies accordingly.

**Request to Solution Architect (small delta annex only):** read prior complete main report and this section. Map components/contracts retained vs modified; clarify shared backend vs local privilege boundary, desktop discovery and local adapter interface, secure guest cross-device handoff, metadata index rights/freshness, platform-target distinctions, cloud-vs-local sequencing. Give 1 recommended architecture delta and precise open Founder decisions. Compare Electron/Tauri/Flutter only if a real implementation driver emerges; no speculative tech study or vendor experiment. Store proposed annex in Dropbox `/SkillBot/work/task-14/TASK_00014_SOLUTION_ARCHITECT_CLIENT_CHANNEL_DELTA.md`.

**Then Engineering Lead (after Architect annex):** critically review only the delta against existing engineering plan, identify changes to S0–S8 dependency graph, first executable foundation slice, API compatibility, Desktop execution/test/security, effort/cost difference and short go/no-go checks for Claude Code vs Codex and cloud targets. Recommend what to build first; do not write code under this planning review. Store `/SkillBot/work/task-14/TASK_00014_ENGINEERING_LEAD_CLIENT_CHANNEL_DELTA.md` in Dropbox.

**Product Lead:** consolidate original reports and both deltas into one material decision package; no new separate research loop, no implementation task yet, no edits to approved BASE, no final stack or channel/target roadmap presumed. Preserve all original task-14 reports and Zoo Code annex.


## 12. Product Lead review of Architect client/channel delta (2026-10-28)

**Received / read in full:** `/SkillBot/work/task-14/TASK_00014_SOLUTION_ARCHITECT_CLIENT_CHANNEL_DELTA.md`. **Disposition:** accepted FOR ENGINEERING DELTA REVIEW, not final Founder scope, stack or roadmap sign-off. Preserve original reports/annex.

Architect proposes D-01: shared modular domain/Next.js backend proposal with stable separately versioned Desktop HTTPS API; distinct desktop local OS permission boundary, target-specific Claude Code and Codex adapters; rights-limited and freshness-aware skills metadata index; cross-device guest intent handoff with per-action local reauthorization; Telegram as later thin client. Main BASE F1–F7 unchanged. No Desktop implementation approved.

**Product Lead concern requiring Engineering Lead resolution:** Architect's strict source-side confirmation for each one-time transfer may block the real-world case where a user finds a skill on a work computer or phone and later opens Desktop at home after source device/session is unavailable. Compare two explicitly different security/UX modes: (A) real-time short human code with source confirmation; (B) independently redeemable long high-entropy one-time bearer recovery/continuation link or code, carrying ONLY chosen publicly retrievable Skill identity and nonsecret intent, never credentials, account history, retained uploaded files or prior consent. Evaluate expiration, replay, phishing, brute force, claim theft, preview, guest ownership, lost link/source, shared devices and local operation re-consent. Do not pretend short human-readable code alone is safe asynchronous authorization. Engineer should propose a secure implementable solution and minimal viable UX, not leave this as an unsolved release blocker.

**Engineering Lead next:** read original Engineering Plan, Architect main report and this delta; produce narrowly scoped dependency / initial S0 contracts / sequencing / desktop vs cloud early-proof / resource-impact review in `/SkillBot/work/task-14/TASK_00014_ENGINEERING_LEAD_CLIENT_CHANNEL_DELTA.md`. Challenge whether full Desktop is within first approved BASE: distinguish technical preparation from expanding scope. No implementations, Zoo Code experiments, or vendor account modifications. TASK-00014 remains `review`.


## 13. Product Lead review of Engineering client/channel delta (2026-10-28)

**Received and fully read:** `/SkillBot/work/task-14/TASK_00014_ENGINEERING_LEAD_CLIENT_CHANNEL_DELTA.md`. **Disposition:** ACCEPT technical delta for Founder decision package, not approval to implement, alter frozen BASE, select target/stack/budget or expand first release.

**Convergence:** Architect D-01 and Engineering Lead agree on one shared domain/backend with stable versioned Desktop HTTPS API, initial modular Next.js full-stack + PostgreSQL + durable worker/outbox + isolated untrusted inspector, rights-bounded metadata index, client-specific privileged local executor with separate Claude Code/Codex adapters and qualified evidence. Do not choose Desktop framework yet. Full standalone Desktop is an independent scope/cost decision, not automatically part of BASE v1.0.0.

**Guest handoff UX/security resolution:** two methods (1) short code + source-session confirmation when both devices present; (2) independently redeemable CSPRNG high-entropy single-use link for asynchronous continuation when source is gone, transferring only one public Skill reference + nonsensitive intent, no credentials/guest history/vendor scope/consent. Second method proposed 24h TTL (not approved policy); bearer theft exposes only this public selection, first redeemer wins; GET/prefetch must not consume; atomic redemption, fresh destination guest identity and new consent. Product Lead recommends asynchronous option as useful first behavior, but it must not become account linking or cross-device privilege.

**Engineering plan change:** S0 adds domain/API contracts, actor+device evidence, guest journey and mock limited handoff; no Desktop binary, vendor writes or premature multi-platform releases. Engineer estimates prior 120–242 engineer-days, +21–45 for early channel deltas (overlaps possible), +45–85 for Desktop first OS/adapter, +12–25 for second local adapter; unverified planning scenarios without reserve or calendar commitment. Start of actual S0 needs Founder approval of architectural/financial envelope.

**Founder material decisions still open:** (a) initial shared modular stack/infra envelope; (b) whether Desktop is in first BASE release or later supported channel; (c) route sequencing constrained by real vendor rights and evidence, cloud Claude consumer / eligible ChatGPT workspace vs local Claude Code/Codex proof; (d) asynchronous guest transfer privacy/TTL/replay policy; (e) source rights/packaging, privacy/region, budgets and acceptance grade before live production. No further documentary research cycle needed. TASK-00014 remains `review` pending Founder material approval; TASK-00015 not created.


## 14. Founder-requested independent stack comparison: A vs B1 vs B2 (2026-10-28)

**Status:** comparative decision preparation only; no stack/roadmap/BASE approval, code or new TASK. Founder narrowed TypeScript architecture choices to exactly: **A** modular Next.js full-stack + TypeScript + PostgreSQL; **B1** React/Vite SPA + independently deployed NestJS API + TypeScript + PostgreSQL; **B2** Next.js Web frontend (SSR/SSG/BFF only as justified) + independently deployed NestJS API + TypeScript + PostgreSQL. In ALL cases keep separately bounded durable worker/outbox, isolated read-only untrusted-content inspector, rights-bounded source metadata index, and future standalone Desktop + Telegram client compatibility. React/Vite and Next.js are alternate Web frontends within B, not competing backend options.

**Independent parallel evaluations:** Solution Architect and Engineering Lead must independently compare all three without reading each other's new comparative report until both are completed. Existing TASK-00014 architectural/engineering reports and channel deltas are common source material and should all be read. No incumbent advantage to A and no automatic SEO victory for B2. Assess actual search-engine-indexable public Skill detail/category pages vs client-only discovery; SSR/SSG/ISR, SEO, UX and caching conditions; stable versioned HTTPS API for Desktop, Web security/auth/BFF, runtime/deployment topology and frontend/backend duplication; domain isolation, durable workflow, security for ZIP/URL inspector, actor consent/evidence, cross-device guest handoff, guest/account Workspace, external source rights; API contracts and shared TS packages, tests/CI/CD, operational complexity/cost, realistic migration from prior S0–S8, staffing and maintainability. State assumptions and uncertainties, distinguish technical capability from observed evidence, present side-by-side tradeoffs and ONE ranked recommendation with explicit reversal conditions.

**Architect output:** `/SkillBot/work/task-14/TASK_00014_SOLUTION_ARCHITECT_STACK_COMPARISON_A_B1_B2.md`; focus structural merits, boundaries, consequences, ADR candidate. **Engineering Lead output:** `/SkillBot/work/task-14/TASK_00014_ENGINEERING_LEAD_STACK_COMPARISON_A_B1_B2.md`; focus implementation/deploy/test effort scenarios, S0 changes, operational burden, concrete DoD and earliest end-to-end proof. Neither agent updates approved documents, creates tasks, codes or performs new vendor integrations. Product Lead reconciles after BOTH reports, then Founder approves or rejects the architecture. TASK-00014 remains `review`.


## 15. Founder stack approval — DEC-019 (2026-10-28)

**APPROVED:** React + Vite + TypeScript Web, independent NestJS + TypeScript shared versioned HTTPS API, PostgreSQL; durable worker/outbox and isolated read-only untrusted ZIP/URL inspector. See `project-docs/product/SKILLBOT_DECISIONS_CLEAN.md` **DEC-019**. Founder explicitly approved this after separate Solution Architect and Engineering Lead long-term Vite assessments. **No planned migration to Next.js.** Full Skill pages may remain React/Vite; if actual acquisition/rendering requirements demand it, evaluate prerender/SSR with React Router Framework Mode first. Next.js requires a distinct later justification and decision.

**Review status:** stack choice closed; TASK-00014 retains `review` because first supported source/target/evidence, scoped S0 authorization, infrastructure/spend/privacy and Desktop delivery boundaries remain unresolved. Existing earlier proposals for Next.js full-stack are superseded **only as stack recommendations**, not discarded as historical architectural evidence. All F1–F7 requirements remain fixed. No implementation authorized and no TASK-00015 created.
