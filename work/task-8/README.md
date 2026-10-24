# TASK-00008 — План контролируемой практической проверки SkillBot: Claude Free Web + iOS

**Task ID:** `00008`  
**Status:** `done`  
**Assigned To:** Engineering Lead  
**Independent Review:** Solution Architect (после подготовки Engineering Lead)  
**Product Review / Coordination:** Product Lead  
**Source:** согласие Founder начать подготовку практической проверки, 2026-10-24  
**GitHub Source of Truth:** `4aker/SkillBot`, branch `main`  
**Dropbox Working Space:** `/SkillBot/work/task-8/` (создать по необходимости)

## Цель и граница разрешения

Подготовить **конкретный безопасный Experiment Plan** для проверки SkillBot-пути с существующими Skill-источниками и разрешёнными механизмами **Claude Free в браузере и в iOS-приложении на iPhone**. Founder согласовал использование этих двух surfaces для проверки и начало подготовки.

**Это поручение разрешает проектирование, проверку публичной документации и подготовку плана, но НЕ запуск загрузок/install, code execution, тестирование аккаунта Founder, изменение настроек, работу с личными данными или разработку SaaS.** Фактическое выполнение тестов начнётся отдельно после принятия плана Founder.

## Неприкосновенная рамка — Product Vision / DEC-016

> SkillBot — единая точка доступа к AI Skills, которая сопровождает пользователя от его запроса до применения подходящего Skill в привычной AI-среде.

> SkillBot объединяет существующие источники AI Skills и разрешённые механизмы разных AI-платформ в единый, понятный и проверяемый пользовательский путь от запроса до использования Skill.

Claude web и iOS — **используемые поверхности существующей платформы**, не конкуренты SkillBot. Эксперимент обязан проверять цельный маршрут, а не только «ZIP загружается». A Discovery и B Compatibility & Connection — равноценные пользовательские ценности, C Efficiency — сквозной элемент. Не утверждать Claude как первую платформу продукта/MVP.

## Обязательный адресный контекст

Читать актуальные версии в GitHub и указать реально прочитанные SHA:
- `agents/roles/AGENT_ENGINEERING_LEAD.md`;
- `agents/roles/AGENT_SOLUTION_ARCHITECT.md` — для маршрута independent review;
- `project-docs/product/PRODUCT_VISION.md`;
- `project-docs/product/SKILLBOT_DECISIONS_CLEAN.md`, прежде всего DEC-016;
- `project-docs/product/PRODUCT_PROTOTYPE_DIRECTION.md`;
- `project-docs/governance/DOCUMENT_WORKFLOW_PROTOCOL.md`;
- `work/task-5/RESULT-v2.md`;
- `work/task-6/RESULT-v1.md`;
- `work/task-7/RESULT-v1.md`.

**Детальная техническая зависимость:** прочитать полный отчёт `/SkillBot/work/task-7/TASK_00007_TECHNICAL_JOURNEY_FEASIBILITY.md` в Dropbox, включая source/provenance, Claude entitlement, evidence, unknowns и E1–E5. Остальные полные отчёты — только при точной необходимости.

Актуальные официальные источники Anthropic проверить заново, в частности:
- https://support.claude.com/en/articles/12512180-use-skills-in-claude
- https://support.claude.com/en/articles/12512198-how-to-create-custom-skills
- https://support.claude.com/en/articles/12111783-create-and-edit-files-with-claude
- https://support.claude.com/en/articles/15520349-use-claude-cowork-on-web-desktop-and-mobile

Не переносить документированное **mobile Cowork** на обычный Claude iOS chat без проверки. Не приписывать iOS возможность ZIP upload без явной документации/наблюдения.

## Планируемый объект испытания

**Один личный тестовый аккаунт Claude Free**, два интерфейса: `claude.ai` в браузере (фиксировать browser/OS) и **Claude iOS app** (фиксировать версию). **Один безопасный, понятный тестовый Skill** с прослеживаемым происхождением и чётким контрольным поведением. Предложить 1–2 документируемых кандидата либо полностью обозримый минимальный текстовый Skill без запуска скриптов, сетевых запросов, секретов и чувствительных данных. Подготовка тестового Skill/ZIP в плане — описание состава и метода инспекции, **не выполнение/установка сейчас**. Предусмотреть лимиты бесплатного тарифа.

## Что должен содержать Experiment Plan

1. **Предпосылки и preflight:** реальные возможности аккаунта Free, `Settings → Capabilities → Code execution and file creation`, доступность `Customize → Skills` в web и iOS; точное различие настройки, native ZIP upload, отображения и вызова Skill. Где отсутствует UI — зарегистрировать `UNKNOWN / NOT AVAILABLE ON TESTED SURFACE`, без обхода прав.
2. **Две поверхности, один аккаунт:** проверка загрузки на web, отдельная попытка выяснить, поддерживается ли upload в iOS, обнаружение Skills на каждой surface, возможная cross-surface видимость; ни наличие shared account, ни текст документации не считать доказательством реальной синхронизации.
3. **Сценарий A:** потребность обычным языком → осознанное решение, нужен ли Skill → выбор существующего источника/кандидата → provenance/inspection → совместимость с `Claude Free web/iOS` → authorized connection → visible evidence → конкретная проверочная задача. Допустим `NO_SKILL_NEEDED` и честный отказ.
4. **Сценарий B:** заданный URL/ZIP/Skill → identity/revision/license → read-only inspection → entitlement/permission → native guided upload/enable → visibility в web/iOS → safe task; если upload iOS недоступен — это фиксируемый UX/compatibility outcome, а не провал всей концепции.
5. **Сценарий C:** где можно сократить пользовательские шаги и повторный ввод между web и iOS, не пропуская предупреждения, consent, provenance и проверку.
6. **Операциональный пошаговый протокол** для Founder как тестировщика: последовательность действий, что сфотографировать/записать (без паролей, секретов и приватных данных), ожидаемое наблюдение, fallback, время/лимиты, критерии STOP и восстановления настройки. Не требовать и не собирать credentials.
7. **Доказательства:** отдельно S1 package inspected; S2 conditional compatibility; S3 action reported; S4 platform discovered (источник наблюдения, поверхность, версия, timestamp); S5 task succeeded и осторожная атрибуция Skill. Нельзя засчитывать S5 просто по хорошему ответу без достаточного invocation evidence; сохранять `UNVERIFIED` при его отсутствии.
8. **Безопасность:** ZIP/path traversal, injection, third-party contents; безопасный test fixture, отсутствие исполнения чужих скриптов; допуск только своего и явно доверенного аккаунта, никакой admin/remote write и обход тарифных ограничений.
9. **Матрица acceptance и тестовый журнал:** A/B, web/iOS, positive/negative, permission denial, unknowns. Чёткие PASS/FAIL/BLOCKED/UNVERIFIED и критерии завершения.
10. **Минимальные реальные ресурсы:** что и кем должно быть предоставлено (аккаунт, iPhone, браузер, safe Skill, user consent), ограничения и что дополнительно необходимо явно согласовать Founder перед тестом.
11. **Review handoff:** готовый план для независимого review Solution Architect, с вопросом, действительно ли тест проверяет объединение источника и native mechanism в единый пользовательский путь, а не только функции Claude.

## Product Lead preliminary review — 2026-10-24

**Status:** `in_review` — Engineering Lead plan received and inspected in Dropbox; accepted **for independent Solution Architect review only**, not approved for execution.  
**Verified full plan:** `/SkillBot/work/task-8/TASK_00008_EXPERIMENT_PLAN.md`.

**Review focus:**
1. Synthetic `skillbot-format-check` supports controlled connection and execution tests but **does not establish real source federation/discovery**. Confirm valid A/B boundaries and document this limitation.
2. Output following instructions is not sufficient proof of Skill invocation; assess independent evidence/attribution and honest `UNVERIFIED`.
3. Founder already observed on Claude Free iOS: `Code execution and file creation` is present; `+` → `Skills` exposes a searchable list of five entries (`/deep-research`, `/google-workspace`, `/import-memory`, `/morning`, `/skill-creator`). These are **user-supplied screenshot observations**, not proof of custom upload or actual invocation. Account/feature state can change.
4. Ensure ordinary Claude Free iOS Chat is not conflated with paid Cowork, and future Web/iOS consent/security checks remain explicit.

**Next handoff:** Solution Architect → Product Lead → Founder approval before actual account operations. Preserve full Dropbox report and folder. No authorization to execute experiments.

## Product Lead — correction request after independent review (2026-10-24)

**Status:** `in_progress` — Solution Architect review completed; `ACCEPT WITH REQUIRED CORRECTIONS`. Product Lead accepts this review and returns the existing Engineering Lead plan for targeted correction; **execution not authorized**.

**Independent review (read in full):** Dropbox `/SkillBot/work/task-8/TASK_00008_INDEPENDENT_ARCHITECTURE_REVIEW.md`. **Existing plan:** `/SkillBot/work/task-8/TASK_00008_EXPERIMENT_PLAN.md`. Both full files must be preserved.

**Engineering Lead — address all seven R1–R7 in the full independent review, without rebuilding the experiment:**

- **R1 source boundary:** mark synthetic `skillbot-format-check` as a controlled fixture, NOT demonstrated real catalog discovery/federation; include one read-only publicly documented source identity/provenance mapping example without importing or executing third-party code. If reading the public source requires future authorization, label the step planned/not observed.
- **R2 independent A/B:** make intent/selection/NOT_NEEDED A evidence distinct from known-artifact/inspection B evidence; explicitly attribute any reused connection/discovery step to the original run ID. Do not claim two independent installations.
- **R3 S5 eligibility:** distinguish `TASK_OUTPUT_MATCHED`, `INVOCATION_SIGNAL_OBSERVED`, `ATTRIBUTION_CONFIDENCE`. Full S5 only for adequate platform-generated evidence of invocation of this exact custom Skill on the same surface/run; otherwise `PARTIAL/UNVERIFIED`. Baseline alone does not prove invocation. Adjust AC-05/AC-08 and final PASS definition.
- **R4 iOS known baseline:** incorporate Founder-observed Claude Free iOS `Code execution and file creation` and the searchable `+` → `Skills` list with five observed entries `/deep-research`, `/google-workspace`, `/import-memory`, `/morning`, `/skill-creator`; source USER OBSERVED screenshot, not custom upload or invocation.
- **R5 surface separation:** mark `CLAUDE_FREE_WEB_CHAT`, `CLAUDE_FREE_IOS_CHAT`, `CLAUDE_PAID_COWORK_EXCLUDED` distinctly in acceptance criteria and test log. No parity inference.
- **R6 consent/security/restoration:** capture initial values/screenshots for changed settings/toggles, explicit Founder consent for each account mutation, exact fixture inventory, network/code-execution residual risk, STOP cases and reconciled final state. On failed restoration use `RESTORATION_BLOCKED / ESCALATE` rather than success; do not modify other Skills, accounts or settings.
- **R7 reporting honesty:** distinguish completion of a controlled investigation from positive capability evidence; `BLOCKED/UNVERIFIED` can complete learning, but cannot become `FULL_E2E_PASS`. Separate per-surface A/B/C outcomes and untested source federation.

**Handoff:** Engineering Lead saves a clearly named revised full plan in the **existing** Dropbox task-8 folder (leave original and independent review intact), submits exact path for Product Lead verification; Product Lead checks R1–R7 and obtains only any necessary focused architectural follow-up. Founder separately authorizes actual Claude account operations after review. **No test, ZIP upload, code execution, account setting changes, new tasks, agents, architecture, platform selection, MVP or SaaS development authorized by this correction request.**

## Final Product Lead acceptance — 2026-10-24

**TASK-00008 planning deliverable ACCEPTED; preparation complete (`done`). Execution is NOT authorized and ALL LIVE TESTS remain NOT RUN.**  

**Accepted full v2:** Dropbox `/SkillBot/work/task-8/TASK_00008_EXPERIMENT_PLAN_v2_R1-R7.md` — Product Lead read and reviewed.  
**Original and independent review retained:** `TASK_00008_EXPERIMENT_PLAN.md`, `TASK_00008_INDEPENDENT_ARCHITECTURE_REVIEW.md` in same Dropbox folder.  

**R1–R7 reviewed:** bounded public source provenance exercise (not actual federation), A/B separate observations with explicit reused connection evidence, strict S5 invocation eligibility vs output, Founder-observed iOS baseline, distinct Free Web/Free iOS/paid Cowork exclusion, per-action consent and verified restoration, and separate investigation-completion vs capability-success status. All conditions fulfilled **as planning/evidence rules only**, none tested. Revised plan approved for Founder decision on whether to execute on the user's own Free account.

**Reserved:** Founder explicitly approves any future test-account operations, capability toggle changes, fixture ZIP preparation/upload, safe chat runs, read-only public-source exercise and anonymized evidence capture. Founder approval to start has **not** yet been given. Product architecture/MVP/platform for launch remain unselected.

## Порядок и результат

Engineering Lead сохраняет полный `TASK_00008_EXPERIMENT_PLAN.md` (или другое ясное имя) в Dropbox `/SkillBot/work/task-8/` и передаёт Product Lead точный путь. **Затем** Product Lead направляет его на отдельный независимый review Solution Architect. После review Product Lead представляет Founder план и запрашивает явное разрешение на фактическое исполнение, риски и объём действий.

**Критерии приёмки:** минимум лишних шагов, два интерфейса одного Free аккаунта, полный A/B путь и C, явные hypotheses vs observed, конкретный safe Skill и чеклист test evidence, no premature SaaS architecture/stack/MVP, исполнение NOT RUN.

Основные отчёты и папка Dropbox остаются после закрытия. Исполнитель не меняет GitHub/статус самостоятельно. Новых агентов и параллельных задач не создавать.

## Live experiment interim results — 2026-10-24

**Founder subsequently authorized the controlled experiment**, and user-operated account actions were performed. The earlier “execution NOT RUN” entries above refer to the **planning-review stage**, not current experiment state.

**Canonical short results:** [RESULT-v1.md](./RESULT-v1.md), accepted as a **partial documented observation**. Full detailed report `TASK_00008_EXPERIMENT_RESULTS_v1.md` generated as a downloadable Markdown artifact in Product Lead conversation; it has **not yet been saved to Dropbox**.

**Observed:** verified own ZIP; Web on iPhone browser imported `skillbot-format-check`, showed `Loaded skill skillbot-format-check` and correct output; native iOS discovered same Skill and displayed `Навык загружен → skillbot-format-check` with correct output. Windows Desktop synced same account/chat and operator supplied successful loaded-Skill output in text. This is **one Claude account, three surfaces, not three AI providers**.

**Still open:** public-source read-only mapping and actual A Discovery, negative/NO_SKILL_NEEDED path, measured C, baseline (if authorized), detailed account state reconciliation and final disposition of test Skill. **Do not close live experiment or claim product-level E2E validation solely from these positives.** Planning deliverable remains `done`; live experiment is `in_progress`. No authorized deletion or change to other Skills.


## FINAL TEAM HANDOFF — 2026-10-24

**Product Lead decision:** The positive native Skill connection/use route has been demonstrated and accepted. **Research outcome closed**; do not require more experiments, fixture deletion, baseline, public-source sampling or account-retention decisions to acknowledge the observed result. Untested cases remain explicitly unverified.

**Current canonical accepted result:** [RESULT-v2.md](./RESULT-v2.md) — read this before starting downstream work. [RESULT-v1.md](./RESULT-v1.md) is historical interim reporting. The `Status: done` above now covers preparation and the accepted tested positive-path result; it **does not assert** full exhaustive protocol execution or validated SkillBot SaaS.

**Engineering Lead:** acknowledge the result, capture implications for permitted native handoff/cross-surface reuse and technical constraints in brief reply to Product Lead; no independent testing, solution selection or implementation authority inferred.

**Solution Architect:** acknowledge the result and supply architectural implications for a minimal end-to-end prototype while preserving A/B/C and DEC-016, no premature ADR or platform/MVP/stack decision.

**Product Lead:** integrate both notes for Founder's prototype-scope discussion, not an automatically approved implementation. Full detailed report supplied in conversation as `TASK_00008_EXPERIMENT_RESULTS_v1.md` and not yet saved in Dropbox; do not claim otherwise.

