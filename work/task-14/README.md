# TASK-00014 — Technical Implementation Plan for SkillBot BASE v1.0.0

**ID:** `00014`  
**Status:** `todo` — technical planning handoff prepared; no engineering work automatically started  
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
