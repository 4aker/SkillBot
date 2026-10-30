# S0-A P1 — Environment Preflight Result

**Task:** TASK-00015 — S0-A prerequisite environment gate
**Verdict:** `FAIL` — environment is not ready; **S0-A coding remains BLOCKED**
**Executed:** 2026-10-30 23:48 (+02:00), Founder's local Windows host, DeepSeek Harness (`dsh-pwsh-local`), workspace `E:\SkillBot`
**Source SHA consulted:** `c8ef18d299956e88c9041189f9f87d97dbd70554` (`main`, clean)
**Mode:** read-only diagnostics only. No installations, no Windows feature changes, no P2/P3, no Docker pulls, no containers, no application code.

This is a P1 evidence report. It is not `ENVIRONMENT_READY` and not S0-A acceptance.

## Observations

| Check | Observed | Verdict |
| --- | --- | --- |
| OS / architecture | Windows 10 Pro, version 2009 (22H2), build **19045**, 64-bit | PASS |
| CPU | Intel Core i3-1005G1 @ 1.20 GHz | — |
| Virtualization flags | `VirtualizationFirmwareEnabled=False`, `SecondLevelAddressTranslationExtensions=False`, `VMMonitorModeExtensions=False` | UNKNOWN |
| Hypervisor | `HypervisorPresent=True` (contradicts the firmware flags above) | UNKNOWN |
| RAM | 8 319 664 128 B (7.75 GiB) total | UNKNOWN (at the low edge for Docker Desktop + Linux/Postgres) |
| Storage E: | 15 147 307 008 B free of 32 340 176 896 B | UNKNOWN |
| Storage C: | 23 367 479 296 B free of 144 633 229 312 B | UNKNOWN |
| WSL binary | `C:\Windows\System32\wsl.exe` present; `where.exe wsl` exit 0 | — |
| `wsl --version` | exit **1** — prints legacy usage/help text, no version output | FAIL |
| `wsl --status` | exit **50**, no readable status | FAIL |
| `wsl --list --verbose` | exit **1** — prints legacy help text | FAIL |
| Windows feature `Microsoft-Windows-Subsystem-Linux` | **Disabled** | FAIL |
| Windows feature `VirtualMachinePlatform` | Enabled | — |
| Windows feature `Microsoft-Hyper-V-All` | Disabled | — |
| Docker CLI | `docker` not recognized; `docker --version`, `docker version`, `docker compose version`, `docker info` all exit 1 | FAIL |
| Docker services | `Get-Service '*docker*'` returned nothing | FAIL |
| Git | `main...origin/main`, clean tree, HEAD `c8ef18d` | PASS |
| Node / npm | `v22.22.3`, `10.9.8` | PASS |

## P1 criteria mapping

- **PASS required conditions met:** supported Windows build/edition and x64; clean Git state; expected Node/npm.
- **Not met:** WSL 2 availability (disabled feature, non-functional CLI), Docker Engine/Compose (absent entirely).
- **Unresolved:** hardware virtualization state, RAM/disk sufficiency.

**P1 result: FAIL.** Per `S0-A_ENVIRONMENT_READINESS.md`, any mandatory FAIL/UNKNOWN means `S0-A HOLD`.

## Blockers

1. **WSL is disabled.** `Microsoft-Windows-Subsystem-Linux` feature state is `Disabled`, and the `wsl.exe` client is the legacy binary without `--version`/`--status`/`--list` support (exit 1 / 50 / 1). Docker Desktop's WSL 2 backend cannot be provisioned.
2. **Docker is absent.** No CLI on PATH, no Docker service, no Engine or Compose. This is not "CLI without daemon".
3. **Virtualization cannot be confirmed.** Hypervisor is present while firmware virtualization, SLAT and VM-monitor extensions read as `False`; this is consistent with a running hypervisor masking the firmware view, but it does not prove WSL 2 capability.
4. **Resources are unproven.** 7.75 GiB RAM and 15.1 GiB free on E: are not demonstrated sufficient for Docker Desktop + Linux image + PostgreSQL.

## Deviations and limitations

- The P1 specification asks for **non-elevated** PowerShell; the Harness shell runs **elevated** (`IsInRole(Administrator)=True`). All executed commands were read-only.
- `wsl` writes UTF-16; outputs were decoded for reading. No environment variable dumps, credentials, registry data, machine name or device identifiers are included.
- Node/npm/Git versions match the values previously recorded by the Founder; they are freshly observed here.

## Not performed

P2 remediation, P3 disposable PostgreSQL proof, any installation, Windows feature changes, Docker pulls, container creation, application branch or S0-A implementation.

## Evidence retention

Full command transcript and readings retained by Founder; a copy of this evidence is placed in the Dropbox task Working Space `work/task-15/` when the connector/path is available to the executor.
