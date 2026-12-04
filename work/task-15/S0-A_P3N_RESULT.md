# S0-A P3-N — Native PostgreSQL 17 readiness proof (result)

**Task:** TASK-00015 — S0-A prerequisite, P3-N
**Specification:** `work/task-15/S0-A_P3N_SPEC.md` @ `c6e86cb` (branch `docs/task-15-p2n-install`), authorized by Founder in PR #3
**Verdict:** **PASS** — all seven specification steps completed, temporary objects removed, no residue
**Executed:** 2026-10-31, workspace `E:\SkillBot`, Harness shell (elevated, unsandboxed)
**Base SHA:** `9aae0c8474f5eef665d9b2dec193a0249bf6a9bf`

## 1. Baseline

| Check | Observed |
| --- | --- |
| Service `postgresql-x64-17` | Running |
| Listeners on 5432 | `127.0.0.1:5432`, `[::1]:5432` only (loopback) |
| `psql --version` | `psql (PostgreSQL) 17.11` |
| `pg_isready -h 127.0.0.1 -p 5432` | `accepting connections`, exit **0** |
| Authenticated `SELECT 1` as `postgres` | `1`, exit **0** |

## 2. Collision check (before any change)

| Object | Present |
| --- | --- |
| role `skillbot_s0a_probe` | no |
| database `skillbot_s0a_preflight` | no |

No pre-existing object was touched.

## 3. Creation (isolated, temporary)

| Statement | Result |
| --- | --- |
| `CREATE ROLE skillbot_s0a_probe LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION PASSWORD …` | `CREATE ROLE`, exit 0 |
| `CREATE DATABASE skillbot_s0a_preflight OWNER skillbot_s0a_probe` | `CREATE DATABASE`, exit 0 |

The role password was generated at runtime, passed only through process environment variables, never
printed, never written to disk, Git or Dropbox. The superuser credential used for the administrative
statements was likewise environment-only.

## 4. Proof as the temporary non-superuser role

| Probe | Output | Exit |
| --- | --- | --- |
| `SELECT 1;` | `1` | 0 |
| `SELECT current_user \|\| '\|' \|\| current_database();` | `skillbot_s0a_probe\|skillbot_s0a_preflight` | 0 |
| role attributes | `super=false createdb=false createrole=false replication=false login=true` | 0 |
| database owner | `skillbot_s0a_probe` | 0 |

## 5. Service restart and re-verification

Only `postgresql-x64-17` was restarted (`Restart-Service -Name postgresql-x64-17 -Force`).

| Check | After restart |
| --- | --- |
| Service status | Running |
| `pg_isready` | `accepting connections`, exit **0** |
| `SELECT 1` as `skillbot_s0a_probe` | `1`, exit **0** |

## 6. Cleanup and absence verification

| Statement | Result |
| --- | --- |
| `DROP DATABASE IF EXISTS skillbot_s0a_preflight` | `DROP DATABASE`, exit 0 |
| `DROP ROLE IF EXISTS skillbot_s0a_probe` | `DROP ROLE`, exit 0 |
| role remaining | **false** |
| database remaining | **false** |

## 7. Notes

- No S0-A coding, no Docker/WSL, no Windows feature change, no unrelated service touched.
- The earlier P2-N deviation (`listen_addresses = '*'`) is resolved: the cluster now binds loopback only.
- Credentials are absent from this document, from Dropbox evidence, and from all command lines.
- S0-A remains on HOLD pending Product Lead acceptance of P3-N and the remaining gate decisions.

## 8. Evidence

Full transcript: Dropbox `work/task-15/TASK_00015_P3N_POSTGRES_READINESS_EVIDENCE.md`.
