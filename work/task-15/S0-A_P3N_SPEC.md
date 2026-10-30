# TASK-00015 — P3-N local PostgreSQL readiness

Owner: Engineering Lead. Executor: DeepSeek Harness. Approval: Founder, PR #3 comment 6535139479. Source: Engineering Lead PR #3 comment 6535105375.
Status: authorized for P3-N only; S0-A HOLD.

## Scope
1. Capture service `postgresql-x64-17` status, listeners on 5432, PostgreSQL version and pg_isready including exit codes. Verify authenticated SELECT 1 in postgres using local interactive authentication.
2. Check that database `skillbot_s0a_preflight` and role `skillbot_s0a_probe` do NOT already exist. Stop on either collision; do not change existing objects.
3. Create only an isolated temporary role `skillbot_s0a_probe` with LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION and database `skillbot_s0a_preflight` owned by that role. Enter required credentials interactively and privately.
4. Prove connection as the temporary non-superuser role, SELECT 1 -> 1 exit 0, verify current_user/current_database and effective privileges.
5. Restart only service `postgresql-x64-17`; verify Running, pg_isready and re-run SELECT 1 under temporary role.
6. Remove only the temporary role and database created in this exact run, then verify absence. Stop on any mismatch or unexpected condition.
7. Publish non-sensitive execution evidence in an independent GitHub documentation branch/PR and the existing Dropbox task folder, according to DOCUMENT_WORKFLOW_PROTOCOL.

## Limits
Founder has authorized all above bounded P3-N operations in PR #3. Local non-production host only. No S0-A coding, Windows feature changes, Docker/WSL, changes to unrelated services, or removal of pre-existing resources. Credentials must never be printed, committed, or placed in reports. Founder may provide credentials through local interactive prompts. An unsuccessful `psql -w` proves only that no noninteractive password was supplied; it does not mean interactive login is impossible. Avoid inventing PR details: this file is the binding git-readable specification.

No credential rotation is included in the authorized work.
