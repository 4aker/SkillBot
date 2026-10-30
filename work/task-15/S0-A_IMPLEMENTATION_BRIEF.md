# TASK-00015 — S0-A Implementation Technical Brief (Engineering Lead)

**Status:** ENGINEERING HANDOFF READY — S0-A only; Founder manually initiates Harness.  
**Author/owner:** Engineering Lead. **Product acceptance:** Product Lead.  
**Canonical authority:** `work/task-15/README.md` §§10–16, especially §16 (native PostgreSQL route, environment gate lifted); DEC-019 in `project-docs/product/SKILLBOT_DECISIONS_CLEAN.md`; immutable `project-docs/product/functions-version/SKILLBOT_FUNCTIONAL_BASE_v1.0.0.md`; root `AGENTS.md`; `project-docs/governance/MODEL_ASSIGNMENT_POLICY.md` and `DOCUMENT_WORKFLOW_PROTOCOL.md`.  
**Prepared from current GitHub main:** task blob `19ed006f3aed41a1258926d310fca01a1efee5b3`; AGENTS blob `3ea4c194d62f0706d64e22e63286ce25ec10d7f6`. Always re-read latest main before execution and report actual starting commit.

## 1. Assignment / execution boundary

- **Executor:** local DeepSeek Harness on Founder's Windows host (`E:\SkillBot`), shell `dsh-pwsh-local` (unsandboxed).
- **Provider:** DeepSeek API; **assigned model:** DeepSeek V4.1 Flash; **reasoning:** High; **risk:** medium. Founder verifies the exact available model identifier and reasoning in Harness UI before launch. Do not silently substitute; fallback to Codex GPT-6.1 Sol Medium **only after Product Lead reassignment**.
- **Scope:** S0-A reproducible bootstrap, **not** S0-B–H. Product Lead §16 lifted the old Docker gate: use **native PostgreSQL 17.11 Windows service**, no Docker/WSL requirement or Docker installation.
- **Approval boundary:** local repository file creation and ordinary non-elevated dev commands in the dedicated feature branch are within approved S0-A. **Creating/altering PostgreSQL roles/databases, changing service configuration, restarting services, opening ports/firewalls, installers/admin escalation, removing existing resources and other OS/data mutations are *not* automatically authorized** by this brief. If the app requires a new local DB login/database, stop at the DB setup gate and obtain **specific Founder approval** naming objects and operations before running them; do not use the shared `postgres` superuser as app identity. No production or paid infrastructure.
- **Existing risk acceptance:** earlier exposed `postgres` credential is accepted by Product Lead **only for localhost non-production development** under §16, not staging/production. Never repeat/persist it in GitHub, prompts, logs or app `.env.example`. No remote DB listeners.

## 2. Expected minimal layout

```text
E:\SkillBot\
  apps/
    web/                    React + Vite + TypeScript SPA
    api/                    independent NestJS + TypeScript HTTP API
  packages/
    contracts/              minimal TS workspace/package scaffold only
  .github/workflows/ci.yml
  package.json              npm workspaces + reproducible root scripts
  package-lock.json         committed lockfile
  .gitignore
  .env.example              placeholders only, no real credentials
  README.md                 Windows local runbook
```

Use **npm 10 workspaces** already available with Node 22; avoid introducing a global package manager. Basic lint, typecheck, test and build scripts must be runnable from the root. Pick exact compatible dependencies and record resolved versions in lockfile. Keep package structure minimal; do not implement domain/application services, ORM migrations, Inspector, worker/outbox, authentication, consent, Skills adapters or simulated user workflows in S0-A. An empty scaffold in `packages/contracts` is sufficient; contract design is S0-B.

## 3. Concrete implementation

**A. Git safety.** From `E:\SkillBot`: inspect `git status --short --branch`, `git branch --show-current`, `git rev-parse HEAD`, `git remote -v`. Fetch canonical main and fast-forward local main **only if clean and unambiguous**; never reset, clean, force push or discard existing user work. Create branch `feature/task-15-s0-foundation` from current `origin/main`; if already exists, inspect before deciding, do not overwrite. All app code changes on this branch only. Preserve existing governance/docs; do not merge other draft evidence PRs into this branch unless separately authorized.

**B. Web.** Vite React TypeScript app booting at `http://localhost:5173` by default, showing a minimal SkillBot bootstrap page and API health indicator (actual HTTP request, including graceful unavailable state). Web never accesses PostgreSQL directly. No real Skill discovery or mock consent flow.

**C. API.** Independent NestJS TypeScript process at `http://localhost:3000` by default; implement `GET /api/v1/health` with JSON containing service status and **real PostgreSQL connectivity** (simple parameter-free `SELECT 1` using a pooled application DB connection). Return non-success on unavailable DB; do not claim healthy with mock response. Keep response stable and minimal; no secret/config information in HTTP responses or logs. Only localhost dev CORS origin for Vite; use host binding avoiding LAN exposure. API DB login should have minimal privileges. Make graceful shutdown close pool.

**D. Native DB.** Use existing `postgresql-x64-17` service, `127.0.0.1:5432`, Postgres 17.11. Do not use `postgres` admin for runtime. Define placeholders for `PGHOST`, `PGPORT`, `PGDATABASE`, `PGUSER`, `PGPASSWORD`; locally ignored `.env` for development, never log full connection strings. The actual app DB and role are separate from the deleted P3-N probe objects. Proposed distinct names `skillbot_s0_dev` and `skillbot_s0_app` (names are proposals, **not creation authority**). Before any DB creation, report exact operations and obtain Founder authorization; check nonexistence and halt on collisions. Test connection as the app login; no migrations or domain tables yet. No DB cleanup as routine handoff.

**E. CI.** GitHub Actions on PR/push to feature branch using Node 22, `npm ci`, lint, typecheck, unit smoke tests, build; Linux `postgres:17` **CI service container** with healthcheck and fixture-only credentials, then API health/DB integration smoke. This does **not** require local Docker and must not deploy or use paid services. Prefer a bounded runner and timeout; avoid secret-dependent CI or broad permissions (`contents: read`). Verify CI outcome in GitHub, not only workflow YAML validity.

**F. Local docs.** Document reproducible Windows PowerShell commands including `npm ci`, `npm run dev`, `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`; include explicit API/Web ports, DB service status and native `psql` query, `Invoke-RestMethod http://localhost:3000/api/v1/health`, expected success and how to diagnose DB-down failure. Record `npm` workspace command differences if needed. Distinguish command examples from actually executed tests; no production deployment instructions.

## 4. Validation and acceptance evidence

| Gate | PASS proof |
| --- | --- |
| Git | clean starting state recorded, feature branch and commit SHA; no app changes on main |
| Dependencies | fresh `npm ci` from committed lockfile succeeds |
| Web | Vite serves page on loopback; HTTP/browser load observed, not just compiled |
| API | Nest starts on loopback and `GET /api/v1/health` returns correct JSON + success with **real app-user DB query** |
| DB negative | temporarily unavailable/invalid DB connection makes health fail (no false positive); restore healthy state without modifying shared service or unrelated data |
| Baseline QA | `npm run lint`, `npm run typecheck`, `npm test`, `npm run build` pass and show exit 0; no fake passing placeholder tests |
| GitHub CI | actual workflow run green, including PostgreSQL service + API integration check (provide run URL and commit SHA) |
| Windows reproducibility | root README documents native Postgres install/use, service path, app role setup with Founder-gated operations, start/stop commands |
| Safety | no secrets committed; no Docker/WSL changes; S0-B–H absent; root AGENTS/BASE/DEC-019 unchanged |

If tests cannot be run, report **NOT RUN/FAIL**, never PASS. A meaningful smoke test must assert API/DB behavior; don't count a no-op test. Do not require Postgres service shutdown for negative test; inject an invalid port or a separate test config instead. Verify no secrets in staged diff before commit. If CI cannot be triggered due repository settings/permissions, mark CI **BLOCKED**, not green. Delivery acceptance remains Product Lead's decision after Engineering Lead review.

## 5. Ordered Harness handoff and deliverables

1. Founder selects assigned model/reasoning and starts the local Harness run by referring to **TASK-00015 §16, root AGENTS.md, and this brief**. Coding Agent reads `DOCUMENT_WORKFLOW_PROTOCOL.md` in full, reconciles latest main, records exact source commit and confirms safe branch creation.
2. Agent scaffolds workspace/Web/API/CI and env template without touching OS/DB service. **Before creating DB objects**, submits a bounded proposal identifying object names, grants and local secure credential entry; awaits explicit Founder consent. Existing approval to implement S0-A does not grant these data mutations.
3. After approval, complete non-superuser DB setup and actual local tests; implement no more than S0-A. Collect command outputs/exit status; publish substantive engineering evidence to existing Dropbox `/SkillBot/work/task-15/` if accessible (if connector missing, report blocker for Product Lead to route), with concise GitHub PR summary.
4. Commit/push the feature branch; create a **draft PR to main** for Engineering Lead review, never merge. Handoff must give feature branch, commit SHA, PR URL or exact push blocker, changed files, model/reasoning as verified by Founder, executed commands and results, CI run URL, native DB status, issues/remaining security exception and any measurable costs.
5. Engineering Lead independently reviews PR/diff and test evidence. Product Lead alone accepts S0-A and authorizes next stage; do **not** begin S0-B–H automatically.

**Go/no-go:** The environment **preflight** is accepted under §16 for native DB. **Application S0-A** is *not* yet implemented or accepted. This brief is an engineering implementation specification, not proof that the Harness ran.
