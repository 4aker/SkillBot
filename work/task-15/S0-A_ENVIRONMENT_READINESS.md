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

## Engineering Lead preflight specification — proposal (2026-10-30)

**Verdict:** `BLOCKED / UNVERIFIED`. This is a documentation-only acceptance plan, **not authority to run Harness commands, install packages, alter Windows, or start S0-A**. Founder runs approved commands locally; Product Lead coordinates. Windows build/edition, WSL, virtualization, available storage, Docker Engine/Compose and PostgreSQL have not been observed here. Node/Git status is historical Founder evidence, not a fresh runtime probe. Root `AGENTS.md` applies.

### Gate P1 — read-only PowerShell diagnostics (Founder may authorize this bounded command set)

Use ordinary, **non-elevated** PowerShell in `E:\SkillBot`. Do not run `git pull`, checkout, installation commands, cleanup, feature toggles or system updates during P1. Commands expected to fail when components are absent must have their exit codes retained; they are not permission to repair automatically.

```powershell
Set-Location 'E:\SkillBot'
Write-Host '=== OS / ARCH ==='
Get-ComputerInfo | Select-Object WindowsProductName,WindowsVersion,OsBuildNumber,OsArchitecture
Write-Host '=== CPU / VIRTUALIZATION / RAM ==='
Get-CimInstance Win32_Processor | Select-Object Name,VirtualizationFirmwareEnabled,SecondLevelAddressTranslationExtensions
Get-CimInstance Win32_ComputerSystem | Select-Object TotalPhysicalMemory,HypervisorPresent
Write-Host '=== STORAGE ==='
Get-Volume -DriveLetter E -ErrorAction SilentlyContinue | Select-Object DriveLetter,SizeRemaining,Size
Get-Volume -DriveLetter C -ErrorAction SilentlyContinue | Select-Object DriveLetter,SizeRemaining,Size
Write-Host '=== WSL ==='
where.exe wsl
wsl --version
wsl --status
wsl --list --verbose
Write-Host '=== DOCKER ==='
Get-Command docker -ErrorAction SilentlyContinue | Select-Object Source,Version
docker --version
docker version
docker compose version
docker info --format '{{.ServerVersion}} / {{.OSType}}'
Write-Host '=== DOCKER SERVICES ==='
Get-Service '*docker*' -ErrorAction SilentlyContinue | Select-Object Name,Status
Write-Host '=== REPO / EXISTING TOOLCHAIN ==='
git status --short --branch
git rev-parse HEAD
node --version
npm --version
```

Record command output and failure codes **without secrets**. `Get-ComputerInfo` build values, `wsl --version` plus default distro version, virtualization capability, Docker **client versus server** and `linux` container mode are separate observations. `wsl --list --verbose` does not prove WSL kernel and Docker daemon healthy on its own. Do not publish full environment variables, credential stores or Docker info fields containing internal account/registry details.

**P1 PASS:** supported Windows build/edition and x64, hardware virtualization enabled with WSL 2 available, sufficient RAM/disk for Docker Desktop + Linux/Postgres, clean tracked Git state and expected Node/npm. Docker absence is an explicit FAIL for the full environment gate, though the diagnostic step itself may complete. **P1 UNKNOWN:** missing command output, access denied, contradictory virtualization state or unverified minimum OS/RAM/storage suitability. Verify Docker Desktop's currently applicable Windows and licensing requirements before installation; avoid inventing a universal exact disk/RAM cutoff.

### Gate P2 — remediation, only after Founder explicitly approves relevant system actions

1. If virtualization unavailable: inspect firmware/Windows virtualization settings; enabling BIOS VT-x/AMD-V, WSL/Virtual Machine Platform features, virtualization-based features and reboots require separate approval; do not auto-run `wsl --install` or `Enable-WindowsOptionalFeature`.
2. If WSL 2 missing/unhealthy: use official Microsoft installation/update process after approval; confirm WSL 2 works after any required restart.
3. If Docker Desktop missing: check licensing suitability, supported Windows edition/build and WSL 2 backend; only then Founder approves download/install and any administrator prompts.
4. If only Docker CLI exists: start/repair Docker Desktop/daemon after approval; do not mistake a CLI version for a running Engine. Confirm `docker version`, `docker compose version`, `docker info`, engine OS type `linux`.
5. If storage insufficient: Founder chooses cleanup; **no automatic deletion or `docker system prune`**. No SQLite, remote paid DB or revised architecture substitution.

### Gate P3 — disposable PostgreSQL runtime proof (separate Founder consent)

**Prerequisites:** P1 OS/WSL and P2 daemon/Compose pass. Pulling a public Postgres image and creating/removing a specifically named disposable container are writes and require explicit consent. Check that `skillbot-s0a-preflight-pg` does not already exist; never delete an unknown pre-existing container. Image tag for smoke test is illustrative, not a production database version lock. Test credentials are ephemeral fixture-only; no host port or persistent volume is published.

```powershell
# Only after Founder approves image pull + disposable container creation/removal:
docker version
docker compose version
docker info --format '{{.ServerVersion}} {{.OSType}}'
docker ps -a --filter 'name=^/skillbot-s0a-preflight-pg$' --format '{{.Names}}'
# STOP if the name already exists. Otherwise:
docker pull postgres:17
docker run -d --name skillbot-s0a-preflight-pg -e POSTGRES_USER=skillbot_preflight -e POSTGRES_PASSWORD=temporary_preflight_only -e POSTGRES_DB=skillbot_preflight postgres:17
# Retry this readiness query briefly while the container initializes, with a bounded attempt count:
docker exec skillbot-s0a-preflight-pg pg_isready -U skillbot_preflight -d skillbot_preflight
docker exec skillbot-s0a-preflight-pg psql -U skillbot_preflight -d skillbot_preflight -v ON_ERROR_STOP=1 -tAc 'SELECT 1;'
# Only after capturing test outputs and confirming the exact disposable name:
docker rm -f skillbot-s0a-preflight-pg
```

**P3 PASS:** Docker server is reachable, Compose v2 exists, Linux engine responds; disposable Postgres container becomes ready; SQL result exactly `1`; approved cleanup removes **only the disposable container** and leaves no test volume/credential. A clean `docker ps -a --filter ...` confirms removal. **FAIL:** inability to pull/run, daemon unavailable, no readiness, SQL error, residual container; do not hide failure or mark DB verified from a CLI-only response. **UNKNOWN:** no captured stdout/exit code or interrupted test. If readiness initially fails during startup, bounded retry of `pg_isready` is appropriate; never repeat `docker run` blindly.

### Release decision and evidence handoff

`ENVIRONMENT_READY` **only if** P1, P2 as required, and P3 all have documented PASS evidence; Product Lead then explicitly releases *S0-A only* under TASK-00015 §13. If any mandatory check FAIL/UNKNOWN, `S0-A HOLD`. Founder shares redacted PowerShell transcript, Docker engine/Compose versions, PostgreSQL `SELECT 1`, cleanup confirmation, and local Git status with Engineering Lead for review. Do not create Git branch, start app coding, modify Harness, install additional agents/skills or run any system changes merely because this document is updated.


## Founder platform decision — P2 (2026-10-30)

Founder chose **retain Windows 10** as the local development OS; do not propose or execute a Windows 11 upgrade as part of P2. This approves the OS target, **not** elevation, feature toggles, installations or reboots.

Engineering Lead P1 review was recorded on PR #1. P1 remains FAIL, S0-A HOLD. P2 must start with compatibility/safety assessment of Windows 10 Pro 22H2 build 19045, WSL 2 and hardware virtualization (P1 CPU capability readings contradict HypervisorPresent), resource sufficiency and Docker Desktop support/licensing. Docker documentation lists build 19045 as an OS requirement but also limits Desktop support to Windows releases still within Microsoft's servicing timeline; Windows 10 mainstream support ended in October 2025. Do **not** assert current Docker Desktop support without resolving this servicing distinction, or install unsupported versions as a silent workaround. Possible ESU enrollment is not proof of Docker support. Before changing Windows features or installing anything, present the minimal safe remediation and seek explicit Founder approval for specific system operations.

Full evidence retained in Dropbox `/SkillBot/work/task-15/TASK_00015_P1_ENVIRONMENT_PREFLIGHT_EVIDENCE.md`; concise evidence in PR #1. Continue normal DOCUMENT_WORKFLOW_PROTOCOL.md handoff. No P3 or coding permission implied.
