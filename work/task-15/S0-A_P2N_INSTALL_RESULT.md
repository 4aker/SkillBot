# S0-A P2-N — Native PostgreSQL 17 installation result

**Task:** TASK-00015 — S0-A prerequisite, native PostgreSQL route (Option B)
**Status:** installed and running; **one configuration deviation from the approved scope remains**
**Executed:** 2026-10-31, workspace `E:\SkillBot`, Harness shell (elevated, unsandboxed)
**Source SHA consulted:** `9aae0c8474f5eef665d9b2dec193a0249bf6a9bf`
**Authorization:** `S0-A_P2_COMPATIBILITY_PLAN.md` §§7–9 (Founder installation authorization)

## 1. Pre-install checks (all clear)

| Check | Result |
| --- | --- |
| Existing `psql` / `pg_isready` / `pg_ctl` / `initdb` | none found |
| Existing `postgresql*` service | none |
| Port 5432 listener | none |
| `C:\Program Files\PostgreSQL*`, `C:\ProgramData\PostgreSQL` | absent |
| Free space C: / E: | 21.0 GB / 14.1 GB |

## 2. Installer provenance

- Package: **PostgreSQL 17.11**, EDB interactive installer for Windows x64 (current minor of the 17 branch).
- File: `C:\Users\Stas\Downloads\postgresql-17.11-1-windows-x64.exe`, 373 033 224 bytes.
- SHA-256: `F104C552D8495A6F20738C2A03F643164BC64B9985363329E314DEC24559F0B7`.
- Authenticode: **Valid**, signer `CN=EnterpriseDB Corporation` (thumbprint `7BEDD1269FCCF7A5D95F18274750B79893C06C70`).
- Installation performed interactively by Founder; the superuser password was entered only in the installer GUI and is not recorded anywhere in this repository or in Dropbox.

## 3. Verified result

| Item | Observed |
| --- | --- |
| Install root (Founder choice) | `E:\PostgreSQL\17` |
| Data cluster | `E:\PostgreSQL\17\data` (`PG_VERSION` = 17, ~39 MB) |
| Binaries | `E:\PostgreSQL\17\bin\psql.exe` present |
| `psql --version` | `psql (PostgreSQL) 17.11`, exit 0 |
| Service | `postgresql-x64-17` — **Running**, StartType **Automatic** |
| Service binary | `"E:\PostgreSQL\17\bin\pg_ctl.exe" runservice -N "postgresql-x64-17" -D "E:\PostgreSQL\17\data" -w` |
| Listener | `0.0.0.0:5432` and `[::]:5432`, PID 9848 |
| `pg_isready -h 127.0.0.1 -p 5432` | exit **0** (accepting connections) |
| `postgresql.conf` | `listen_addresses = '*'`, `port = 5432` |
| `pg_hba.conf` | only `127.0.0.1/32` and `::1/128` host entries, `scram-sha-256`; `local` entries also `scram-sha-256` |
| Firewall | no rule opening TCP 5432; all profiles enabled, inbound default `NotConfigured` (block) |

## 4. Deviation requiring decision

The approved scope (§8/§9) requires the database to be reachable **only via loopback**. The installer left
`listen_addresses = '*'`, so the server binds `0.0.0.0` and `[::]` in addition to loopback.

Compensating controls currently in place: `pg_hba.conf` rejects any host that is not `127.0.0.1` or `::1`, and
no firewall rule opens 5432. Practical exposure is therefore low, but the approved configuration is not met.

Proposed minimal fix (needs approval because it edits `postgresql.conf` and restarts the service):

1. set `listen_addresses = 'localhost'` in `E:\PostgreSQL\17\data\postgresql.conf`;
2. restart only `postgresql-x64-17`;
3. re-verify: `Get-NetTCPConnection -LocalPort 5432 -State Listen` shows only `127.0.0.1` / `::1`,
   `pg_isready` returns 0.

## 5. Security note

The superuser password was also transmitted in plain text through the chat channel. It must be treated as
compromised. Recommended, Founder-side, without echoing the value anywhere:

```
E:\PostgreSQL\17\bin\psql.exe -U postgres -h 127.0.0.1 -d postgres
\password postgres
```

`\password` prompts twice without putting the secret into command history. Until rotation, the instance should
not be used with that credential outside local experiments.

## 6. Not performed

- No P3-N: no test role/database, no `SELECT 1` as a test principal, no service restart test, no cleanup.
- No Docker, no WSL, no Windows feature changes, no reboot, no S0-A code.
- No change to `postgresql.conf` (deviation reported, not silently corrected).

## 7. Evidence

Full transcript and readings: Dropbox `work/task-15/TASK_00015_P2N_POSTGRES_INSTALL_EVIDENCE.md`.
