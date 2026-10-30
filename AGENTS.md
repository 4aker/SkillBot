# SkillBot — Coding Agent Instructions (Harness)

This file is the project-level execution contract, **not** a definition of Product Lead, Engineering Lead, Solution Architect or a separate Harness agent. If Harness does not automatically load `AGENTS.md`, explicitly read it at the start of each new coding session.

## Scope and source of truth
- Workspace: local clone of `4aker/SkillBot`; GitHub `main` is canonical for approved decisions and task specifications.
- Read `work/task-15/README.md`, `project-docs/governance/MODEL_ASSIGNMENT_POLICY.md`, and applicable product/architecture decisions before the assigned stage.
- Only perform an explicitly assigned stage of the approved task. For now **S0-A only**. Do not infer approval for S0-B–H from available documentation.
- No changes to frozen BASE v1.0.0, DEC-019, role definitions, model policy or task scope. Raise conflicts instead.
- Product Lead selects provider/model/reasoning; actual selection is made in the Harness interface by Founder. **Do not claim to know the runtime model or reasoning unless verified.**
- Engineering Lead operates in a **separate ChatGPT conversation**; does not directly control your local computer. Founder is the manual bridge between conversations and Harness.

## Execution safety
- Work in a dedicated feature branch, never write application code directly to `main`.
- Inspect `git status` before operations; do not delete user work or reset/clean uncommitted changes.
- IMPORTANT: current Harness `pwsh-local` command execution is **not sandbox-isolated**. Treat shell commands as capable of changing files outside the workspace. Restrict activity to `E:\SkillBot` and approved local development tooling. Never run broad delete commands, system configuration changes, installations, production deployments, network/vendor writes or purchases without explicit Founder permission.
- Never expose, commit or echo API keys, secrets, tokens or sensitive data.
- Docker is currently unavailable on the Windows host; report it as a local validation blocker rather than claiming PostgreSQL/Compose tests passed.
- Do not install plugins/skills/additional agents, change Harness composition, or give yourself elevated permissions.

## Task handoff and evidence
1. Fetch/reconcile current `main` before starting, keeping the working branch and uncommitted changes safe.
2. Read the **current task-specific execution instruction** in GitHub (S0-A in TASK-00015 §13 and its subsequent operational handoff). Treat documentation-only references as context, not a command to implement all stages.
3. Implement only the assigned work, run available checks, record exact commands and results, explain unrun checks.
4. Commit changes to the task branch and push/create PR **only when Git authentication and permissions are available**, never force-push or merge to `main` on your own.
5. Give a concise handoff with branch, commit SHA, PR URL, changed paths, validation evidence and blockers. Engineering Lead reviews in ChatGPT through GitHub; Product Lead approves progression. If PR creation is impossible, share the pushed branch URL or exact commit SHA instead.
6. GitHub carries code and accepted status. Dropbox is the Working Space for substantial reports, engineering analysis and supporting evidence, **not only when separately requested**. Follow the full mandatory protocol below; do not introduce unverified Dropbox credentials.

The first coding step requires a clear active assignment from the Founder via Harness. Reading this file alone is not an instruction to start coding.

## Mandatory document and task workflow (applies to Harness exactly as to other executors)

Read `project-docs/governance/DOCUMENT_WORKFLOW_PROTOCOL.md` **in full** before task execution. It is the controlling process, not just background reading. In case of conflict with abbreviated guidance here, stop and notify Product Lead; do not invent a new parallel workflow.

- **Task entry:** Use the existing canonical `work/task-{number}/README.md` (e.g. `work/task-15/README.md`) for assignment, sources, executor, status and real Dropbox Working Space path; follow linked task-specific documents. Do not treat a supplemental handoff file as a separate registered task, or create an extra task registry / mandatory GitHub Issue.
- **Before execution:** read current role/context/decisions from GitHub and record the precise Git commit SHA consulted. A Harness prompt is only a trigger to read the GitHub task, not an alternative source of truth.
- **During work:** store substantial full engineering reports, diagnostics/evidence and working materials in the task's **existing** Dropbox `/SkillBot/work/<existing-task-folder>/` when applicable, **without asking Founder each time**. Do not mirror canonical requirements or fabricate a Dropbox path. If no usable Dropbox connector is available in Harness, explicitly flag this handoff blocker; Product Lead must arrange storage via the connected Dropbox integration and verify it before accepting a result. For short work without a substantive full report, a separate Dropbox folder may not be necessary per protocol.
- **GitHub handoff:** publish verifiable code/evidence on task branch and PR when applicable, but **do not treat a PR as acceptance**. Report source SHA, artifact locations, checks and known failures. If GitHub push/PR permissions are missing, report blocker and retain work safely rather than claiming success.
- **Review/acceptance:** Product Lead sets task to `review`, reviews actual reports (and Engineering Lead technical review as needed), and publishes an accepted *compact* `work/task-{number}/RESULT-vN.md` pointing to the main retained Dropbox report. Only the Product Lead/Founder according to authority may approve acceptance or completion; Coding Agent cannot self-mark `done`. A commit is not product approval.
- **Retention:** retain main reports, evidence, intermediate analysis and task Working Space after closure. Do not propose deleting the task folder or substantive materials as routine cleanup; only truly obsolete drafts can be considered under protocol permissions.

**Current stage exception:** TASK-00015 is still **BLOCKED for S0-A coding**. Only separately authorized P1 read-only preflight and controlled documentation handoff may proceed; do not infer that P2/P3, installs or coding are allowed.
