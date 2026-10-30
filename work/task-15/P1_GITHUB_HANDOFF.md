# P1 diagnostic delivery contract

Status: Product Lead instruction. TASK-00015 remains BLOCKED for application coding.

After the read-only P1 checks defined in S0-A_ENVIRONMENT_READINESS.md, the local Harness Coding Agent must publish a concise, redacted PASS/FAIL/UNKNOWN evidence report to `work/task-15/S0-A_P1_RESULT.md` on a dedicated documentation branch, then push and propose a PR to `main` if GitHub authentication and PR tooling work. No direct write to main and no automatic merge. If publication fails, report the exact blocker and retain the report locally; never claim a GitHub handoff succeeded without a URL or commit SHA. A chat-only Harness answer is not a completed GitHub handoff.

The report contains observed Windows/WSL/virtualization/Docker/storage statuses, relevant non-sensitive version information, failed commands and remaining blockers. Do not include secrets, private account details, device identifiers or full environment dumps. This documentation branch is not an application implementation branch. No installations, system changes, Docker pulls, DB containers or S0-A coding are authorized.

Per DOCUMENT_WORKFLOW_PROTOCOL.md, GitHub holds the concise task status and stable results; substantial full engineering reports and evidence belong in Dropbox's existing task Working Space, if produced. The Product Lead handles the Dropbox handoff if Harness lacks a verified connector. Do not duplicate every GitHub document to Dropbox. Neither P1 publication nor a PR means ENVIRONMENT_READY; that requires the separate P2/P3 gates and review.
