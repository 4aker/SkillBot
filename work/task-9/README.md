# TASK-00009 — SkillBot Product Requirements Baseline (Development Kickoff)

**Task ID:** `00009`  
**Status:** `in_progress`  
**Owner / Author:** Product Lead  
**Product approval:** Founder / Product Owner  
**Downstream:** Solution Architect → Engineering Lead → Product Lead (consolidated roadmap) → Founder approval → implementation  
**GitHub Source of Truth:** `4aker/SkillBot`, `main`  
**Working Space (if substantial drafts needed):** `/SkillBot/work/task-9/`  
**Date:** 2026-10-24  
**Phase:** PRODUCT DEVELOPMENT — **full SkillBot product**, developed iteratively in one coherent codebase; **not** a throwaway prototype or extra technical experiment.

## 1. Founder direction and team operating rule

Founder explicitly directed the team to **start building the SkillBot product rather than spend further cycles proving individual technical capabilities**, following accepted TASK-00005–00008. The agreed sequential governance is:

1. Product Lead proposes product requirements and priorities.
2. Founder reviews/approves the requirement baseline and strategic boundaries.
3. Solution Architect proposes architectural design/options consistent with approved requirements.
4. Engineering Lead independently assesses technical feasibility, delivery sequencing, dependencies, effort and quality.
5. Product Lead consolidates the roadmap; Founder approves consequential choices.
6. Engineering Lead organizes implementation, review and acceptance in increments **that remain parts of the target product**, not unrelated disposable demos.

**Shared context & closed-loop feedback:** Agents read canonical GitHub docs and the *accepted results of relevant other team members* at task start. Product Lead publishes the disposition to `RESULT-vN.md` and makes the next task point to that result. No agent assumes automatic notification from GitHub or Dropbox. Important outcomes must reach both technical agents. Founder receives meaningful tradeoffs, not repetitive rounds of validation.

## 2. Mandatory existing product commitment

DEC-016 immutable:

> **SkillBot — единая точка доступа к AI Skills, которая сопровождает пользователя от его запроса до применения подходящего Skill в привычной AI-среде.**

> **SkillBot объединяет существующие источники AI Skills и разрешённые механизмы разных AI-платформ в единый, понятный и проверяемый пользовательский путь от запроса до использования Skill.**

Use existing sources and permitted native AI-platform mechanisms as components, **not competitors**. User primarily works in familiar AI platforms, not a replacement SkillBot chat. **A Discovery** and **B Compatibility & Connection** equal core value, **C Efficiency & Automation** across both. Adaptive Experience supports beginner and advanced user in one product. Full journey: **Найдите → Подключите → Используйте**, including honest unsupported/not-needed exits.

## 3. Product Requirements — DRAFT FOR FOUNDER REVIEW, NOT YET APPROVED

### Core flows to implement in the target product

**FR-01 / Entry and context:** A user can describe a task in everyday language, or bring a known Skill/link/package. SkillBot obtains only context needed for the target AI environment/surface and adapts detail to user's experience level. Channel(s) of the first release remain a strategic choice, not assumed here.

**FR-02 / A Discovery:** From a task, SkillBot can identify and explain candidate Skills from existing legitimate sources, or conclude that a Skill is unnecessary / no reliable candidate is available. Explain source, intended application, material restrictions and confidence; no invented relevance guarantee.

**FR-03 / B Known Skill:** Accept a user-provided Skill identifier/link/package as allowed by the chosen interface; evaluate identity, known provenance/revision, inspectable content and meaningful safety signals, declared license if discoverable, target-specific compatibility and limitations. Unknown information stays UNKNOWN.

**FR-04 / Shared route model:** Both entries lead to a coherent decision and user guidance: source → inspection and fit → user choice/consent → **permitted** native connection (automated only where truly authorized, otherwise guided) → available platform evidence and use instructions.

**FR-05 / Use and verification:** Help user complete the next step in the familiar AI environment; distinguish `PACKAGE_INSPECTED`, `CONNECTION_ATTEMPTED`, `PLATFORM_DISCOVERED`, `SKILL_INVOKED_IF_OBSERVABLE`, `TASK_SUCCEEDED_IF_OBSERVABLE`, and `UNVERIFIED`. Never imply access to private account or execution without permission.

**FR-06 / Adaptive guidance:** Novice receives actionable plain-language guidance, experienced user concise technical control; same underlying capability, not duplicated products.

**FR-07 / C Efficiency:** Reuse confirmed target preferences and verified inspection results where authorized, avoid duplicate steps, permit user review and manual correction. No consent/security gate bypass.

**FR-08 / Provenance, permissions and safety:** Show known source/version, content and relevant warning, request explicit consent before account/device mutations; use minimum privileges and be transparent about unsupported surfaces.

**FR-09 / Honest outcomes:** `READY_TO_CONNECT`, `CONNECTED_OBSERVED`, `USE_VERIFIED`, `NEEDS_USER_ACTION`, `UNSUPPORTED`, `SKILL_NOT_NEEDED`, `UNVERIFIED` are **proposed semantics**, not final APIs or persisted database states. Clarify in architecture.

**FR-10 / Product lifecycle:** The delivered system must be maintainable and evolvable, with testability, security, observability of its own actions, error handling and clear separation of platform-specific capabilities. No requirement to implement a universal installer.

### Non-functional requirements for architecture to elaborate

- **NF-01:** secrets and tokens protected; least-privilege auth and security review for untrusted packages.
- **NF-02:** reliability, resilience to external changes/feature rollouts, and honest failure conditions.
- **NF-03:** maintainable capability-specific integration boundaries rather than vendor hardcoding everywhere.
- **NF-04:** accessible, clear adaptive UX; avoid forcing Git/terminal on novice users.
- **NF-05:** traceability of user consent, actions and evidence without collecting more personal data than necessary.
- **NF-06:** plan a measurable QA/acceptance strategy; quantitative SLAs, costs and support matrix still to be decided.

### Explicit **open Founder decisions** (do not silently decide)

- Initial product **user entry point(s)**: external Web, Telegram or another channel; whether/how a native in-platform extension is included in first delivery.
- **First implemented AI target surfaces and order**. Claude test is an empirical reference, **not** an automatic decision that Claude must be first in the product.
- Source discovery scope and integration mechanisms actually possible/authorized.
- How much account/profile and persistent state is necessary for useful initial workflows.
- Scope and sequence of production increments; budget, infrastructure and deployment assumptions.
- Definition of “product-ready” initial release vs follow-up increments, without reducing target product to disposable proof-of-concept.
- Any action requiring private user credentials/consent or external write privileges.

## 4. Evidence, constraints and non-goals

Use:
- `project-docs/product/PRODUCT_VISION.md`;
- `project-docs/product/PRODUCT_PROTOTYPE_DIRECTION.md` — retained historical DEC-014 adaptive UX direction, **not** a renewed requirement to build a disposable prototype;
- `project-docs/product/SKILLBOT_DECISIONS_CLEAN.md` especially DEC-012/015/016;
- `work/task-5/RESULT-v2.md`;
- `work/task-6/RESULT-v1.md`;
- `work/task-7/RESULT-v1.md`;
- `work/task-8/RESULT-v2.md` (accepted empirical evidence; do not recast its bounds).

Do **not** invent vendor API guarantees, product launch platforms, stack, MVP, paid pricing, universal remote write or unrestricted federation. Do **not** schedule repeat experimentation merely to avoid proceeding with implementation. Incremental engineering proof and QA within development are allowed when needed to deliver robust code; they are not separate discovery campaigns.

## 5. Acceptance and feedback

This task is **Product Lead-owned**. Before it is declared `done`, Founder must explicitly review/approve requirements and resolve or delegate high-impact open decisions. Then Product Lead publishes `RESULT-v1.md` with approved scope and records the accepted baseline in the appropriate canonical product doc. Only *then* hand approved requirements to Solution Architect; Solution Architect's output goes through Product Lead and Engineering Lead as agreed.

All reviewers must receive links to the eventual accepted decisions and each other's findings. Dropbox full reports remain retained. GitHub commits are not themselves Founder approval.

**Current disposition:** DRAFT SUBMITTED TO FOUNDER FOR REVIEW — NO stack, architecture, platform, budget, release sequencing or actual code implementation authorized solely by this draft.

## Founder decision — requirements baseline accepted for elaboration (2026-10-24)

**Decision:** Founder agreed to use TASK-00009 as the **baseline for sequential product requirements discussion**, and reaffirmed that architecture, stack, infrastructure and development tooling are selected **after requirements** through Solution Architect proposal, independent Engineering Lead review and final Founder approval, before the delivery roadmap and implementation.

**Approval scope:** A/B equal core value, C cross-cutting, DEC-016 and full-product development direction. **This is not yet final approval of all open scope/channel/platform/profile decisions** in §3; they must be brought to Founder in manageable order, decided, and recorded before this requirements task is declared `done`.

**Next Founder discussion:** initial entry channels (external and/or in-platform) and delivery sequencing without deleting either direction from long-term Product Vision. Do not preselect stack, infrastructure, Claude as first release target or a disposable prototype. Communicate finalized decisions and the eventual accepted result to **both** Solution Architect and Engineering Lead via canonical GitHub references.


## Consolidated external-channel consultation — Product Lead review (2026-10-25)

**Status:** recommendations received and reviewed, **PROPOSED FOR FOUNDER DECISION**, not approved architecture/stack.

**Founder discussion context:** convenience comes first; users should be free to begin in an external entry channel, later choose another channel they prefer, without being forced into an internal SkillBot integration. The internal in-AI entry channel is an **optional convenience for returning users** and not a mandatory prerequisite. Channel continuity should reduce repetition, subject to platform permissions and actual accessible state.

**Solution Architect consultation (Founder-provided handoff):**
- Proposed principle **Adaptive Entry Experience**: one persistent user journey from intent/known Skill through permitted connection and observed use, regardless of entry channel; shared business rules/context/permission boundaries and channel-specific UX.
- Preferred architectural **direction**, not approved design: **A2 Channel-neutral Journey Core**, initially exposed via a limited set of lightweight clients. A1 is a possible economical initial representation, A3 a possible later extension. No requirement for native clients at outset.
- GitHub SHA context supplied by reviewer: Product Vision `589ab502`, DEC-016 `a054958f`, Architect role `a9fb1176`, TASK-00005 `40a2fc72`, TASK-00008 `319de199`.

**Engineering Lead consultation (Founder-provided handoff):**
- **WEB-CENTRIC DIRECTION — PROPOSED, NOT APPROVED**, using channel-independent journey logic.
- Evaluated Web-centric against cross-platform-first (Flutter/React Native ecosystem). Web-centric has lower initial delivery/maintenance complexity and natural overlap with Telegram Mini App; cross-platform-first offers earlier native-client consistency but increases initial cost and premature platform work.
- Caveat: reuse of domain logic/contracts does **not** make Web UI automatically portable to native Desktop/Mobile. OS-specific integrations and experience remain additional work.
- Channel sequencing criterion: which interface minimizes steps/friction from user intent to verified Skill usage, factoring support cost and security.

**Product Lead synthesis / recommended decision boundary:**
1. **Approve as product principle (Founder pending):** Adaptive Entry Experience as an *option to change preferred entry channel*, with common task/Skill journey and honest preservation of user context where technically accessible/authorized. **No requirement that every channel offers identical UI/functionality or real-time sync**.
2. **Choose as engineering direction for Architecture study (Founder pending):** **channel-neutral journey logic + Web-first external interface**, built as part of the final product; Telegram can be added as another channel; native Desktop/Mobile only if it decreases friction enough to justify its platform-specific costs. This is a recommendation, NOT a chosen framework/stack or full architecture.
3. **Keep undecided:** Web vs PWA, whether Telegram is Bot/Mini App, desktop Electron/Tauri, mobile Flutter/React Native, backend language, data architecture, hosting, auth, release sequence and target AI platforms — all subjected to downstream Solution Architect proposal + Engineering Lead review + Founder approval.
4. **Retain product A/B/C and DEC-016**, with internal in-AI SkillBot integration as optional later convenience, not required for basic use.
5. **Feedback loop:** After Founder decision, Product Lead will publish accepted result and ensure both technical agents read it before architecture/implementation tasks. No agent may treat these recommendations as approved technical selection.

**Source quality:** concise assessment text supplied directly by Founder from each agent; no independent full technical report path provided here. This section records each agent's stated recommendation, not invented cost numbers or implementation proofs.

