# TASK-00008 — Observed Experiment Results v1 (partial)

**Date:** 2026-10-24  
**Product Lead review:** RECORDED as bounded real-world observations.  
**Experiment status:** `IN_PROGRESS / PARTIAL_DOCUMENTED` — operational close-out and negative/read-only discovery steps remain.  
**Surfaces:** Claude Free Web (iPhone browser), native Claude iOS Chat, extra Claude Desktop Windows.  
**Accepted plan:** Dropbox `/SkillBot/work/task-8/TASK_00008_EXPERIMENT_PLAN_v2_R1-R7.md`.  
**Full report:** `TASK_00008_EXPERIMENT_RESULTS_v1.md` created and supplied as a downloadable file in the Product Lead conversation on 2026-10-24; **not yet uploaded to Dropbox**. Keep the original plan and architecture review intact.

## Evidence summary

| Observation | Evidence quality | Status |
|---|---|---|
| Test fixture `skillbot-format-check.zip` | Local ZIP inspected: sole `skillbot-format-check/SKILL.md`, 639 uncompressed bytes, 517-byte ZIP; SHA-256 `13734cd03c2d792b52b2693c0feb7f91494575ccf8c23ad39442e3d677706a3e` | S1 PASS for own fixture |
| Claude Web `+ Add → Upload skill` available | Founder screenshot, browser on iPhone | UI observed |
| Claude Web accepted upload and listed `skillbot-format-check` v1, enabled | Founder screenshot with native `Uploaded skillbot-format-check` message and contents pane | S3/S4 PASS |
| Claude Web new-chat invocation and task | Founder screenshot with `Loaded skill skillbot-format-check` and correct ACTION/OWNER/NEXT output | S5 UI PASS |
| Native iOS list after Web import | Founder screenshot of exact `/skillbot-format-check`; no second import | S4 iOS PASS; Web-mediated connection |
| Native iOS new-chat invocation | Founder screenshots show correct output and expanded platform indicator `Навык загружен → skillbot-format-check` | S5 iOS UI PASS |
| Windows Desktop | Screenshot of Free account and synced chats; Founder confirms same Skill and supplies `Loaded skill / skillbot-format-check` plus correct output | S4/S5 USER_REPORTED, not independently screen-captured |

The fixture is self-authored for this experiment, **not discovered from a real public Skill source**. The observed named `Loaded skill` UI meets the experiment's **UI evidence** threshold on Web/iOS, not independent server-side telemetry. iPhone browser Web, iOS app and Windows app are three surfaces of **one Claude account**, not cross-vendor compatibility.

## A/B/C coverage and limits

- **B known Skill / connection:** positive guided route observed on Web and iOS, Windows reported. No universal installer or autonomous SkillBot product was tested.
- **A real Discovery:** `NOT_TESTED`; selecting the fixture is a controlled illustration only. Public source identity/owner/commit/license read-only mapping and `NO_SKILL_NEEDED` negative branch not run.
- **C efficiency:** qualitative reuse across surfaces observed; action counts, timings, and baseline comparison `NOT_MEASURED`.
- **Negative/blocked scenarios, detailed security scan output, original/final account settings reconciliation, restoration:** `NOT_RUN / NOT_VERIFIED`.
- **Paid Cowork, cross-vendor support, deployed SkillBot SaaS:** `EXCLUDED / NOT_TESTED`.

## Decision and next action

This is a **successful bounded positive-path observation** for the native Claude handoff and surfaced use of a controlled custom Skill, **not a completed full TASK-00008 field experiment**. Keep the experiment open until Founder decides whether the test Skill stays installed, current settings are reconciled to an approved end state, and skipped checks are marked explicitly or performed with consent. Do not mark `FULL_PRODUCT_VISION_VALIDATED`, do not silently treat documented UI behavior as user study, and do not remove any Skill without Founder approval.

**Detailed source:** sequential Founder screenshots and messages from the SkillBot Product Lead chat on 2026-10-24. Screenshots are not automatically stored in GitHub/Dropbox.  
