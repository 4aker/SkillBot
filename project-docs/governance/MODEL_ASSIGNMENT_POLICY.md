# SkillBot — Model Assignment Policy

**Version:** 0.1.0  
**Status:** approved working operating policy (Founder, 2026-10-30)  
**Owner:** Product Lead  
**Scope:** engineering execution assignments in DeepSeek Harness; no change to product architecture or BASE.

## 1. Operating model and authority

**Founder and Product Lead decide here; engineering implementation executes in DeepSeek Harness.** Founder confirmed that DeepSeek Harness is configured and tested with the Codex subscription. DeepSeek API is planned but **not yet purchased/connected**; it must not be represented as operational until verified. Kimi is a future candidate only.

- **Product Lead** independently selects provider, exact available model, supported reasoning setting, executor, escalation and review requirements for each execution-ready engineering task. No routine Founder or specialist sign-off on model selection.
- **Engineering Lead** defines technical task scope, dependencies, tests, implementer permissions and readiness; orchestrates execution in Harness and independently checks results. May suspend execution for engineering risk and request reassignment, with reason; Product Lead resolves model assignment after hearing technical concerns.
- **Solution Architect** reviews architecture, security/trust boundaries and contracts when needed, not every routine task or model choice.
- **Founder** retains material architecture/product/security scope, budget and new-provider spending approvals; no silent purchases or permissions expansion.
- **DeepSeek Harness** is the unified practical execution environment. A model is an interchangeable resource, **not** a project role. The named Harness need not be a separate homegrown software project; do not build additional orchestration without Founder approval.
- L1 Controlled Manual Routing remains the workflow; no autonomous mass dispatch or additional approval bureaucracy.

## 2. Risk-first selection and economical default

Select by **potential impact of error first**, then difficulty, verifiability, observed reliability, tool capability, availability and *total cost of accepted result* (including rework/review), not raw price or code size.

| Class | Examples | Initial assignment — ONLY if model/setting available | Review |
| --- | --- | --- | --- |
| Routine, low risk | docs, labels, fixtures, small isolated UI edits | DeepSeek V4.1 Flash Off/Low; fallback Codex GPT-6 Luna Low/Medium | normal engineering tests |
| Standard, testable | React components, basic NestJS DTO/CRUD, unit tests | DeepSeek V4.1 Flash High; fallback Codex GPT-6.1 Sol Medium | Engineering Lead |
| Demanding bounded | multi-file but well specified, moderate debugging | DeepSeek V4.1 Flash Max **only if validated**; or Codex GPT-6.1 Sol Medium | Engineering Lead, stronger review on affected boundaries |
| Complex | substantial cross-module logic, hard debugging, DB behavior | Codex GPT-6.1 Sol High | Engineering Lead, architecture consult if boundaries changed |
| Critical/high-risk | guest ownership, auth, consent, evidence, transactional outbox, concurrency, data integrity | Codex GPT-6.1 Sol High/Extra High; GPT-6 Astra only for justified exceptional cases | independent Engineering Lead review and Solution Architect security/architecture review as applicable |

**Availability gate:** supported model names and reasoning combinations must be confirmed in the actual Harness/Codex configuration; examples are starting candidates, not verified provider guarantees. Exact model identifiers supersede labels. DeepSeek V4 Pro High/Max may be evaluated if present, but is not mandatory. Kimi K3.1 Pro is not an approved purchased execution route; assess later against measured benefit.

**Initial operational state:** Codex subscription is available through tested Harness integration; DeepSeek API will be assigned only after Founder purchases/connects it and a small bounded functional test succeeds. Until then use Codex without inventing DeepSeek execution evidence. Preserve subscription capacity when feasible, but never compromise quality or security to save requests.

## 3. Failure, escalation and verification

1. Determine whether failure arose from ambiguous scope, code, tests, environment, permissions, provider availability or model performance.
2. Apply one focused corrective iteration where cause is identified; do not blindly retry unchanged prompts.
3. Reassign or raise reasoning only if evidence supports it. If a provider is down, switch to available executor rather than treating outage as model incompetence.
4. Engineering Lead owns technical defect triage and may stop unsafe execution; architect addresses unresolved architecture/contract issues; Product Lead decides model reassignment; Founder handles material risk/budget/scope.
5. High-risk code requires independent review and executable negative tests. Coding model's own 'done' statement is never proof. Acceptance follows task DoD and existing PR/review controls.
6. Never automatically downgrade critical work because GPT subscription capacity runs out. Pause/escalate safely.

## 4. Minimal task annotation

Every **execution-ready** engineering task/subtask records:
- `Executor: DeepSeek Harness`
- `Provider: Codex subscription | DeepSeek API | verified alternative`
- `Model: exact configured identifier`
- `Reasoning: exact supported setting`
- `Risk: low | medium | high`
- `Review: responsible reviewer and tests`
- `Escalation: concrete trigger and fallback`

Use the existing GitHub task/PR workflow; **do not require GitHub Issues** where current governance uses `work/task-N/README.md`. Keep provider credentials and key/balance out of repository. Assignments can be recorded in implementation subtask handoff instead of duplicating a separate decision log.

## 5. Current SkillBot S0 routing examples (non-execution)

- S0-A bootstrap: standard, DeepSeek Flash High after API readiness; **until then Codex Sol Medium**. Validate local build/CI.
- S0-C guest ownership: high-risk, Codex Sol High + independent security checks.
- S0-F transactional outbox/idempotency: high-risk, Codex Sol Extra High as needed, real DB concurrency/crash tests and independent review.
- S0-H docs/simple fixtures: DeepSeek Flash Low when ready; security tests require stronger review.

No changes to DEC-019, frozen BASE v1.0.0 F1–F7, task scope, S0 authorization boundaries, or first target/source selection. No new agent role or external purchases implied.

## 6. Revision trigger

Product Lead adjusts operational assignments from measured accepted work, availability, actual API spend and failure/rework rates. Significant new costs, role/authority changes or new automated routing require Founder authorization. This working policy can be revised without modifying immutable product BASE.


## 7. Operational readiness update — 2026-10-30

Founder confirmed that the DeepSeek API was purchased/connected and tested successfully with DeepSeek Harness. This supersedes the earlier *pending API connection* status in §§1–2; the policy, risk-first selection criteria, limits on critical tasks and independent review remain unchanged. Product Lead may now assign DeepSeek models when the exact name and reasoning setting are confirmed in Harness. No additional provider purchases are authorized by this readiness update.


## 8. GitHub-based manual handoff (Founder-approved, 2026-10-30)

**Two separate environments:** Product Lead, Engineering Lead and Solution Architect operate in separate ChatGPT conversations. Coding Agent runs locally in DeepSeek Harness on Founder's Windows machine. These conversations have **no automatic shared execution channel**. Founder initiates each Harness run; no one may imply that a ChatGPT role can operate local Harness directly.

**Handoff:** Product Lead publishes the active task and model/reasoning decision to existing GitHub task documentation. Engineering Lead prepares engineering acceptance/instructions in the task context and reviews the subsequent GitHub branch/PR. Founder selects the assigned model in Harness and issues one short starting command referencing the task and `AGENTS.md`. Harness reads GitHub/local checkout, executes only the assigned stage, records actual checks, and pushes a branch/PR if permitted; Founder shares the PR link (or branch/commit) back for independent review. Only Product Lead authorizes progression to the next stage. No new Issues requirement or autonomous cross-chat messages.

**Security:** current Windows shell executor `dsh-pwsh-local` has no filesystem sandbox. Avoid granting unrestricted autonomy, broad destructive operations or secret exposure. Tool writes and model invocations are not evidence of tests. For substantive reports, Dropbox remains optional and is not required for routine S0-A bootstrap. See root `AGENTS.md` for minimum Coding Agent instructions.
