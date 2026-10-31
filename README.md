# SkillBot

SkillBot — a SaaS platform for discovering, evaluating, and integrating AI Skills into existing AI environments, powered by a collaborative AI-agent workflow.

This repository currently contains the **S0-A bootstrap** of the product: a reproducible npm workspace with a React/Vite Web shell, an independent NestJS API and a real PostgreSQL health path. It is **not** a functional SkillBot release; product scope for later stages lives in `project-docs/` and `work/`.

## Stack (DEC-019)

| Layer | Technology |
| --- | --- |
| Web | React + Vite + TypeScript (SPA) |
| API | NestJS + TypeScript, versioned `/api/v1` |
| Data | PostgreSQL 17 (native Windows service `postgresql-x64-17`) |
| Runtime | Node.js 22, npm 10 workspaces |

## Layout

```text
apps/
  web/                React + Vite SPA (http://localhost:5173)
  api/                NestJS API (http://127.0.0.1:3000)
packages/
  contracts/          shared TypeScript API contracts (scaffold only)
.github/workflows/    CI: lint, typecheck, tests, build, API↔PostgreSQL smoke
```

## Prerequisites (Windows)

- Node.js 22 and npm 10 (`node --version`, `npm --version`).
- Native PostgreSQL 17 installed as service `postgresql-x64-17`, listening on `127.0.0.1:5432` only.
- No Docker and no WSL are required for S0-A.

## Local setup

```powershell
cd E:\SkillBot
npm ci
Copy-Item .env.example .env
# edit .env with the local application role credentials (never commit it)
```

The application database and role are **not** created automatically. S0-A stops at the database gate:
creating `skillbot_s0_dev` / `skillbot_s0_app` (or any other name) requires explicit Founder approval
naming the objects and grants. Until then the API health endpoint correctly reports `degraded`.

## Scripts

```powershell
npm run dev          # starts API (build + node) and Web (Vite) together
npm run dev:api      # API only  -> http://127.0.0.1:3000
npm run dev:web      # Web only  -> http://localhost:5173
npm run lint         # ESLint (flat config, TypeScript)
npm run typecheck    # tsc --noEmit across workspaces
npm test             # Vitest: API health unit tests + Web component tests
npm run build        # contracts -> API (tsc) -> Web (vite build)
```

`npm run dev` runs `scripts/dev.mjs`, which spawns both workspace dev scripts and stops both on exit.

## Health check

```powershell
Invoke-RestMethod http://localhost:3000/api/v1/health
```

Healthy (HTTP 200):

```json
{ "status": "ok", "db": "up", "service": "skillbot-api", "checkedAt": "2026-10-31T00:00:00.000Z" }
```

Database unavailable (HTTP 503, same body shape with `"status": "degraded"`, `"db": "down"`).
The API never reports `ok` without a real `SELECT 1` against the pooled application connection.

## PostgreSQL checks

```powershell
Get-Service postgresql-x64-17
& 'E:\PostgreSQL\17\bin\pg_isready.exe' -h 127.0.0.1 -p 5432
& 'E:\PostgreSQL\17\bin\psql.exe' -U <app-role> -h 127.0.0.1 -d <app-db> -tAc 'SELECT 1;'
```

## Troubleshooting

| Symptom | Check |
| --- | --- |
| Health returns 503 `db: down` | service running, `PG*` variables in `.env`, role exists and can connect, `pg_hba.conf` allows `127.0.0.1/32` |
| Web shows `API unavailable` | API not started, wrong `VITE_API_BASE_URL`, CORS origin not `http://localhost:5173` |
| Port already in use | `Get-NetTCPConnection -LocalPort 3000 -State Listen` (API) or `5173` (Web) |

## CI

`.github/workflows/ci.yml` runs on Node 22 with a `postgres:17` service container:
`npm ci` → lint → typecheck → unit tests → build → API health request against the real CI database.
CI never deploys and uses fixture-only credentials.

## S0-B foundation (review pending)

B1 adds schema-only SQL up/down and a fail-closed CI-only migration runner; B2 adds strict runtime transport schemas, inferred types and snapshots; B3 adds offline/negative tests and disposable PostgreSQL 17 constraint/concurrency/rollback CI. See [database safety / Windows runbook](packages/database/README.md) and [contracts/versioning](packages/contracts/README.md).

**Do not apply migrations to local `skillbot_s0_dev`, change its grants or remove its data.** This implementation authorizes no local persistent DDL. Database integration runs only in explicitly opted-in disposable GitHub CI; `npm test` stays offline. No startup migration or local `.env` migration loader exists.

S0-C–H remain unimplemented: guest/session authorization, fixture workflows, consent processing, operation handlers, worker/fencing, restore/status and full E2E. The existing health endpoint is unchanged; proposed transport shapes are not working routes. No production readiness or real installation is claimed.

Governance and task context: `AGENTS.md`, `work/task-15/README.md`, `work/task-15/S0-A_IMPLEMENTATION_BRIEF.md`.
