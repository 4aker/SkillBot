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
