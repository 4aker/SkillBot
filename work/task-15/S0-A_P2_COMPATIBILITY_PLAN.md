# S0-A P2 — Windows 10 compatibility assessment and remediation plan

**Task:** TASK-00015 — S0-A prerequisite gate, stage P2 (assessment and planning only)
**Platform decision:** remain on Windows 10 Pro 22H2 (Founder, 2026-10-30)
**Verdict:** `CONDITIONALLY REMEDIABLE` — no blocker is unfixable, but two decisions require Founder/Product Lead before any system change
**Executed:** 2026-10-30 (read-only), workspace `E:\SkillBot`, Harness shell (`dsh-pwsh-local`, unsandboxed, elevated)
**Source SHA consulted:** `9aae0c8474f5eef665d9b2dec193a0249bf6a9bf`
**Mode:** diagnostics and planning only. **No installation, no Windows feature change, no reboot, no P3, no S0-A.**

This document does not authorize any system operation. Every mutation below is gated on explicit Founder approval.

## 1. Compatibility matrix

| Component | Requirement | Observed | Verdict |
| --- | --- | --- | --- |
| Windows for WSL 2 | Windows 10 x64 **1903+ / build 18362.1049+** ([MS manual install](https://learn.microsoft.com/en-us/windows/wsl/install-manual)) | Windows 10 Pro 22H2, build **19045**, x64 | **PASS** |
| Hardware virtualization | VT-x/AMD-V available to the OS | `systeminfo`: "A hypervisor has been detected"; VBS `VirtualizationBasedSecurityStatus = 2` (running). WMI firmware flags read `False` because the hypervisor masks them | **PASS** (resolved P1 contradiction) |
| WSL optional feature | `Microsoft-Windows-Subsystem-Linux` enabled | **Disabled** | **FAIL** (fixable) |
| Virtual Machine Platform | enabled | **Enabled** | **PASS** |
| WSL 2 kernel / Store WSL | kernel package or Store WSL installed | `C:\Program Files\WSL` absent, no WSL kernel package, no `.wslconfig`; `wsl --status` exit 50 | **FAIL** (fixable) |
| Docker Desktop on Win10 22H2 | Docker docs list build **19045** as the minimum OS | Docker absent; **support status unresolved** — see §2 | **UNKNOWN** |
| Resources | Docker Desktop + Linux images + PostgreSQL | RAM **7.75 GiB**; C: **21.8 GB** free, E: **14.1 GB** free | **RISK** |
| Package manager | winget available for installs | **winget absent**; Microsoft Store presence not confirmed | **FAIL (tooling)** |
| Licensing | Docker Desktop subscription terms | not assessed (no account/entitlement data collected) | **UNKNOWN** |

## 2. The unresolved question: is Docker Desktop supported on Windows 10 today?

Docker's install page still lists Windows 10 22H2 (build 19045) as an OS floor, but Docker also ties support to operating systems still inside Microsoft's servicing window. Windows 10 consumer servicing ended **2025-10-14**; Enterprise/Education ESU does not by itself prove Docker support. P2 therefore does **not** assert that the current Docker Desktop release runs on this host, and does not propose installing an unsupported build as a workaround.

Resolution required before Stage 3: check the release notes of the **exact** Docker Desktop version to be installed for a Windows 10 22H2 statement. Only a positive, version-specific statement permits installation.

## 3. Remediation plan (ordered, approval-gated)

### Stage 1 — enable WSL 2 (approval: system feature + reboot)

1. `dism.exe /online /enable-feature /featurename:Microsoft-Windows-Subsystem-Linux /all /norestart` (requires admin; `VirtualMachinePlatform` is already enabled).
2. Reboot (separate approval; the Harness session will be lost).
3. Install the WSL 2 kernel/Store WSL: `wsl --update`, or the `wsl_update_x64.msi` package from Microsoft if Store WSL is unavailable.
4. `wsl --set-default-version 2`.
5. Verify: `wsl --status`, `wsl --version`, `wsl --list --verbose` — all must return exit 0 with readable output.

Risk: reboot interrupts the session; enabling the feature is reversible via `dism /disable-feature`.

### Stage 2 — decide the Docker route (approval: Product Lead + Founder)

Two options, mutually exclusive for S0:

- **Option A — Docker Desktop (as originally specified).** Requires: confirmed Docker Desktop support for Win10 22H2 (see §2), a Docker subscription decision where the free tier does not apply, ~10–15 GB free disk, and a WSL 2 backend.
- **Option B — native PostgreSQL 17 for Windows (proposal, not a decision).** TASK-00015 §13 already allows "local PostgreSQL via Docker Compose **or equivalent**". A native PostgreSQL service removes both the WSL and Docker dependencies for local development; CI would use a service container in GitHub Actions. This changes the *local runtime*, not DEC-019 (stack stays PostgreSQL), but it changes the P3 proof, so it needs explicit Product Lead/Founder approval and an amended P3 gate.

Recommendation to Engineering Lead: investigate Option A first (matches the approved task text), keep Option B as the fallback if Docker Desktop is confirmed unsupported on Windows 10.

### Stage 3 — install Docker Desktop (only if Stage 2 = Option A)

1. Confirm exact version support (§2) and license entitlement.
2. Install via the official installer (winget is absent; MSI from docker.com), admin approval required.
3. Configure the WSL 2 backend and, if disk pressure persists, relocate the data root to a drive with capacity.
4. Verify: `docker version` (client **and** server), `docker compose version`, `docker info --format '{{.ServerVersion}} {{.OSType}}'` → `linux`.
5. Only then proceed to P3 disposable PostgreSQL proof (§Gate P3 of `S0-A_ENVIRONMENT_READINESS.md`).

### Stage 4 — resources

Free at least ~20 GB on the drive that will host the WSL VHDX and images, or relocate the data root. Deleting files is a Founder decision; no automatic cleanup is proposed.

## 4. Approval checklist (nothing below has been executed)

| # | Action | Approval needed | Reversible |
| --- | --- | --- | --- |
| 1 | Enable `Microsoft-Windows-Subsystem-Linux` | Founder | yes (disable feature) |
| 2 | Reboot | Founder | n/a |
| 3 | Install WSL kernel / Store WSL | Founder | yes (uninstall) |
| 4 | Choose Docker route (A or B) | Product Lead + Founder | decision only |
| 5 | Install Docker Desktop / accept licence | Founder | yes (uninstall) |
| 6 | Free disk space | Founder | n/a |
| 7 | P3 disposable PostgreSQL | Founder (separate consent) | yes (remove container) |

## 5. What P2 does not change

- P1 remains **FAIL**; S0-A remains **BLOCKED**.
- DEC-019 stack unchanged; no Windows 11 upgrade proposed.
- No elevation was requested, no feature was toggled, nothing was installed.
- The elevated Harness shell is a fact of the environment, not a granted permission.

## 6. Evidence

Full readings and command transcript: Dropbox `work/task-15/TASK_00015_P2_COMPATIBILITY_ASSESSMENT.md`.


## 7. Binding route update — Native PostgreSQL on Windows 10 (2026-10-31)

**Product Lead routing decision, acknowledged by Engineering Lead in PR #2:** select **Option B, native PostgreSQL on Windows 10** for S0-A. This is a local development environment choice within TASK-00015 §13's `Docker Compose or equivalent`; DEC-019 still requires PostgreSQL. Earlier sections describing WSL/Docker are retained as historical analysis, **not active instructions**. In particular, do not execute old Stage 1 (enable WSL), Docker Desktop installation or Docker-specific P3. **No installation, service creation, service restart or S0-A coding is authorized yet.**

### P2-N.1 — discovery (read-only, separate limited Founder trigger)

Run from **non-elevated** PowerShell where possible; the existing Harness shell was elevated and is not sandboxed. Avoid credentials and configuration dumps. Check only whether PostgreSQL binaries, a named Windows service and a listener already exist:

```powershell
Get-Command psql,pg_isready -ErrorAction SilentlyContinue
Get-Service 'postgresql*' -ErrorAction SilentlyContinue
Get-NetTCPConnection -LocalPort 5432 -State Listen -ErrorAction SilentlyContinue
```

Record PASS/FAIL/UNKNOWN and relevant nonsecret versions/paths, service names and potential port conflicts. Do not change an existing installation, cluster, port or service. The selected PostgreSQL version/official installer, installation/data directory, loopback port, credentials and privileges require an **explicit later Founder approval** based on discovery, not assumptions.

### P2-N.2 — installation (NOT YET AUTHORIZED)

Only after review of P2-N.1 and Founder permission may the Coding Agent install an official supported native PostgreSQL Windows distribution or configure the approved local service and database. Never overwrite an existing cluster. Keep app secrets outside Git and reports; do not silently raise privileges or reboot.

### P3-N — native PostgreSQL proof (SEPARATELY AUTHORIZED LATER)

The Engineering Lead acceptance proposal requires: the designated Windows PostgreSQL service actually runs; `pg_isready -h 127.0.0.1 -p <approved-port>` returns exit 0; after verifying absence, create a fresh isolated test role/database; execute `psql -X -v ON_ERROR_STOP=1 -h 127.0.0.1 -p <approved-port> -U <test-role> -d <test-db> -tAc 'SELECT 1;'` with exit 0 and output exactly `1`; separately approved restart **only** that designated service and recheck SQL; cleanup only created test role/database with approval and confirm absence. No plaintext passwords in CLI args or GitHub. Reproducible Windows setup and GitHub Actions Linux PostgreSQL service are required for S0-A, but CI does not substitute for native P3-N evidence.

**P3-N remains unrun and blocked** until explicit Founder approval; the S0-A coding gate remains HOLD. For P2-N.1 use the established DOCUMENT_WORKFLOW_PROTOCOL: concise evidence in a task-linked GitHub documentation branch/PR, substantial evidence in existing Dropbox `/SkillBot/work/task-15/`. Do not merge PR #2 without review.


## 8. Product Lead proposal — native PostgreSQL 17 on Windows 10 (2026-10-31)

**Planning only; this does not grant installation permission.** Founder confirms PostgreSQL is absent. Option B is selected. Docker/WSL stages are superseded.

- **Distribution:** PostgreSQL 17.x, Windows x64, latest maintained minor from installer linked at https://www.postgresql.org/download/windows/ (EDB). Confirm exact installer, signature and host compatibility before use.
- **Installer:** interactive official installer, not unattended; PostgreSQL server and command-line tools. pgAdmin optional; StackBuilder unnecessary.
- **Program path:** `C:\Program Files\PostgreSQL\17\`; new dedicated data cluster proposed in the installer default data location on C: if free space/permissions suffice. No overwrite of any pre-existing cluster.
- **Service and network:** dedicated PostgreSQL Windows service created only with approval; proposed port 5432 if free; bind only to `127.0.0.1` for local development, do not expose database externally.
- **Credentials:** Founder enters a unique strong superuser password in installer UI. Never place secrets in prompts, CLI arguments, GitHub or Dropbox. App-specific least-privilege role and database are separately scoped.
- **Pre-install checks:** non-destructive confirmation of OS/installer compatibility, free space, port/service conflicts and install destination. Stop on conflicts. Existing elevated, unsandboxed Harness shell does not authorize system modifications.
- **Validation:** verify binary and Windows service after install. Separate Founder approval is required for P3-N test: connectivity, isolated test DB/role, `SELECT 1`, approved service restart, safe cleanup.

**Approval boundary:** Founder must explicitly approve download and interactive installer launch, creation of the new Windows service/data directory, and use of port 5432. Do not install, reboot, modify Windows features or initiate S0-A coding solely because this proposal is written.


## 9. Founder installation authorization (2026-10-31)

**Founder explicitly approved** the native PostgreSQL 17 Windows installation proposal in §8: download the official Windows x64 installer, verify provenance/compatibility and absence of conflicting service/port, launch the **interactive installer** with Founder-entered password, create one new local PostgreSQL service/data cluster at the approved default location and restrict DB network access to loopback (`127.0.0.1`, port `5432` if free). This authorization is limited to the specified host preparation, not a blanket elevated-shell permission.

**Execution conditions:** preserve existing user data; stop if any installed PostgreSQL instance, occupied port, incompatible installer, insufficient disk space, unexpected account/privilege request or deviation from approved scope is found. Do not record the postgres password, automate password entry or expose it in a command line. The Founder handles required installer GUI/UAC/password entry. Record observed installer version, service name, path, installed binary versions, non-secret configuration and any blockers. Respect `AGENTS.md` and `DOCUMENT_WORKFLOW_PROTOCOL.md`: substantive evidence in existing Dropbox Working Space, concise GitHub result via task-linked branch/PR. If the Harness cannot control the installer GUI, provide the official installer link and exact minimal Founder UI actions rather than claiming installation complete.

**Not authorized:** Docker, WSL feature changes, unrelated system modifications/reboots, remote DB exposure, P3-N test database/role creation, service restart/cleanup or application coding S0-A. P3-N requires separate explicit Founder authorization after installation verification. Do not merge PR #2 without review.
