# TASK-00015 — S0-A Environment Readiness / Engineering Lead handoff

**Status:** ASSIGNED TO ENGINEERING LEAD — technical plan and acceptance criteria pending. **S0-A application coding: BLOCKED.**
**Assigned by:** Product Lead. **Owner of technical specification/review:** Engineering Lead (separate ChatGPT conversation).
**Execution environment:** Founder's local DeepSeek Harness on Windows, workspace `E:\SkillBot`. **Execution is not authorized by this document.**
**Priority:** prerequisite to S0-A. **Source:** `work/task-15/README.md` §§11–15, DEC-019, `AGENTS.md`, `project-docs/governance/MODEL_ASSIGNMENT_POLICY.md`.

## Verified known conditions
- Repository `4aker/SkillBot`, local `main` clean at `13d4c77` when last confirmed by Founder; subsequently the canonical task was updated in GitHub (commit `4c4f1ca`). Local checkout may need safe fast-forward before any future execution.
- Git 2.54.0, Node 22.22.3, npm 10.9.8 working.
- Harness PowerShell `dsh-pwsh-local` functional but **not filesystem sandboxed**.
- Docker and Docker Compose not available on Founder's machine at prior check.
- WSL 2, OS edition/build, hardware virtualization, Docker daemon and actual PostgreSQL connectivity **not verified**.
- No S0-A feature branch/code started. Approval for local-only S0-A does not override environment gate.

## Engineering Lead deliverable (planning only)
1. Read current canonical S0-A constraints, DEC-019 and root `AGENTS.md`; note real prerequisites versus optional tooling.
2. Define minimum Windows/WSL 2/Docker Desktop/Compose/PostgreSQL runtime requirements *for the approved stack*, with Windows version/virtualization/resource checks where applicable. If technically justified alternatives exist, distinguish them as proposals; do not silently change the approved architecture.
3. Provide a **read-only** Harness preflight with exact Windows PowerShell commands, expected observations and `PASS / FAIL / UNKNOWN` criteria. Avoid commands that modify OS features, install software, alter PATH, reboot or touch files outside approved scope.
4. Provide a separate, ordered remediation procedure for detected failures. Mark any actions requiring Founder approval (installer execution, Windows features, BIOS virtualization, admin rights, restart, destructive cleanup).
5. Define an executable, minimal runtime validation: Docker Engine and Compose available; disposable PostgreSQL starts, becomes healthy and answers a query; cleanup plan and exact evidence to retain. Explicitly distinguish configuration existence from running services.
6. Define the go/no-go release gate for S0-A coding. If the environment is blocked, identify the blocker and **do not** hand off coding.
7. Note Harness shell is unsandboxed. Keep tools confined to approved commands/paths; never commit secrets or claim checks passed without observable evidence.

## Handoff contract
- Engineering Lead writes the proposed diagnostic plan and readiness criteria **in this file or a clearly linked file under `work/task-15/`**, and reports its commit SHA or link.
- Product Lead checks scope and coordinates Founder-approved system operations.
- Founder explicitly starts a bounded preflight/remediation in Harness using the approved GitHub instruction; Engineering Lead has no direct access to local Harness.
- Only after verified `PASS` and Engineering Lead technical confirmation does Product Lead release S0-A coding.
- No extra agents, automatic model routing, GitHub Issues or Dropbox integrations required.

**Do not interpret assignment as approval to implement S0-A or to install Docker now.**
