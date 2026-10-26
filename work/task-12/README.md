# TASK-00012 — Проверка источников и разрешённых маршрутов подключения Skills

**ID:** `00012`  
**Статус:** `done` — документальный объём принят Product Lead; Founder согласился не запускать отдельные новые Claude Web / Claude Code live tests на текущем этапе; см. `RESULT-v1.md`  
**Заказчик:** Founder / Product Owner  
**Координатор:** Product Lead  
**Исполнители:** Technical Feasibility Analyst (G1/G2/G5), Solution Architect (маршруты Claude Web и Claude Code), Engineering Lead (контроль безопасных технических проверок и evidence)  
**Дата:** 2026-10-26  
**GitHub:** `4aker/SkillBot`, ветка `main`  
**Dropbox Working Space:** `/SkillBot/work/task-12/`

## 0. Основание и предел утверждения

Founder 26.10.2026 утвердил предложенные Product Lead направления: **Claude Web — пользовательский Web-first путь**, **Claude Code — проверяемый технический путь**, параллельно **условия законного использования SkillsMP и Skills.sh и provenance/sample из Anthropic Skills**. Это утверждение исследовательского направления и безопасного ограниченного proof scope, **не** выбор production target, архитектуры, API, стека, roadmap, инвестиций или внесение изменений в неизменяемую BASE v1.0.0.

Founder сохраняет право принимать окончательные существенные решения **после обсуждения с Product Lead**. Нельзя трактовать согласие на исследование как согласие использовать личные/рабочие аккаунты Founder, тратить деньги, получать секреты, выполнять сторонние записи или запускать неизвестный код.

### Обязательный Context Refresh

До выполнения каждый специалист читает:
1. Собственную роль в `agents/roles/`.
2. `project-docs/governance/DOCUMENT_WORKFLOW_PROTOCOL.md`.
3. `project-docs/product/SKILLBOT_FUNCTIONAL_BASE.md` и `project-docs/product/functions-version/SKILLBOT_FUNCTIONAL_BASE_v1.0.0.md`.
4. `project-docs/product/functions-version/SKILLBOT_FUNCTIONAL_V1.md`, `SKILLBOT_FUNCTIONAL_V2.md` — только для границ.
5. `work/task-10/RESULT-v1.md`, `work/task-11/RESULT-v1.md` и оба полных отчёта TASK-00011 в Dropbox (v2 приоритетный).
6. Этот README.

В отчёте — `CONTEXT_REFRESH_COMPLETE`, точные пути, версии и реально прочитанные Git blob SHA. Не заменять документальный refresh памятью отдельного чата.

**Version semantics:** BASE v1.0.0 — утверждённые требования первой, ещё не реализованной версии SkillBot. BASE v1.1.0 пока не существует; пул V1/V2 не является roadmap. Не создавать новый BASE.

## 1. Работа A — источники, лицензии, provenance (Technical Feasibility Analyst)

- **SkillsMP:** получить актуальные опубликованные правила API/search, допустимое коммерческое использование, квоты и противоречие docs/pricing. Если необходимо письменное подтверждение оператора, подготовить конкретные вопросы и черновик обращения; **не отправлять** его без отдельного разрешения Founder.
- **Skills.sh:** проверить требования Vercel OIDC к независимому SaaS, права на API/cache и ограничения на использование чужого содержимого; отделить API-access от Skill license и результатов audit.
- **Anthropic Skills:** выбрать только открыто лицензированный небольшой образец из официального происхождения для безвредного read-only proof; отдельно отметить отличия лицензий документных Skills.
- **F2 sample:** показать на конкретном безопасном `SKILL.md` какие поля подтверждают `owner/repo/path/commit/hash/license`; не исполнять и не устанавливать пользовательские ZIP.
- **G5:** подтвердить официальными vendor docs, доступны ли *независимому SkillBot* законные third-party consumer write и read-back механизмы; отсутствие документации = `UNKNOWN`, не `UNSUPPORTED`.

Отчёт `TASK_00012_SOURCE_RIGHTS_AND_PROVENANCE.md` в Dropbox. Если нет коммерческих прав или подтверждения vendor — фиксировать как **BLOCKED/UNVERIFIED**, без обходного scraping.

## 2. Работа B — Claude Web Web-first journey (Solution Architect, Engineering Lead консультирует)

- Построить **конкретный** путь A Discovery и B Known Skill от SkillBot web до нативной Claude Skills UI (Free включён условно), минимальными шагами, правами, безопасным handoff и возвращением пользователя.
- Разделить `prepare package` / `native upload by user` / `UI accepted` / `discovered` / `invoked`. Отдельно показать, что сервис действительно может сделать **сам** и что требует consent/native action.
- Определить тестовые предпосылки, UX критерии, доказательства, блокирующие условия, поддержку guest и возврата. Если нет доверенного правового основания для перепаковки чужого Skill, не обещать загрузку.
- Проверять документацию и **только неавторизованные read-only действия**. Реальная ZIP загрузка в тестовый vendor account, использование его учётных данных, изменение настроек, создание/удаление Skills — только после отдельной явной санкции Founder на конкретный тестовый аккаунт, пакет и точные действия.

Отчёт `TASK_00012_CLAUDE_WEB_JOURNEY.md` в Dropbox. Проверка UI как факт может быть `NOT EXECUTED` до санкционированного теста.

## 3. Работа C — Claude Code technical proof (Engineering Lead, Architect консультирует)

- Проверить официальные native пути локального `SKILL.md` и marketplace/plugin **отдельно**, способы проверки обнаружения/действительного invocation.
- Разработать **воспроизводимый, безопасный и ограниченный** тест: точная версия Claude Code, отдельно выделенное окружение, открыто лицензированный безвредный Skill, согласие владельца устройства и тестового аккаунта, допустимые локальные filesystem операции, критерии результата и восстановления.
- Различать разрешённый локальный write и недоказанный доступ удалённого SaaS к компьютеру пользователя.
- **Не запускать установку, shell-команды с эффектом, плагины или изменения аккаунтов/файлов без отдельного согласованного тестового окружения и разрешения Founder.** До этого статусы `DOC-VERIFIED / PLAN-READY / NOT EXECUTED`.

Отчёт `TASK_00012_CLAUDE_CODE_TECHNICAL_PROOF.md` в Dropbox.

## 4. Decision gates и минимально необходимые доказательства

**G1 — источники:** официальные условия, лицензии конкретных пакетов, допустимость бизнеса и API.  
**G2 — происхождение:** read-only фиксированный лицензированный sample, хеш/commit и потенциальные риски, без запуска.  
**G3 — Claude Code:** подготовить protocol native local proof, отдельно согласовать реальные действия.  
**G4 — Claude Web:** подготовить protocol web upload/read-back, отдельно согласовать vendor account action.  
**G5 — разрешённые write/read-back:** только явно доказанные API/surface/entitlement; честное `UNKNOWN`.  
**G6 — user/guest continuation:** минимальный контекст, разрешения и неопределённый outcome; никаких секретов в URL и blind retries.

Следующая точка принятия решения: Product Lead сопоставляет три отчёта, даёт Founder короткие варианты **какой один или два live proof санкционировать, с точными аккаунтами, устройствами и образцами**. Пока эта точка не пройдена — только документальная/безопасная read-only проверка. Не выдавать выполнение части задач за успешную production интеграцию.

## 5. Работа и отчётность

- Специалисты работают независимо по своим направлениям, согласуют только контракт interfaces и явные допущения. Любые конфликтующие заключения пересылаются Product Lead; не перезаписывать чужие отчёты.
- Оригинальные полные отчёты, сравнительные матрицы и proof plans остаются в `/SkillBot/work/task-12/`; Product Lead проверяет фактическую доступность.
- По результатам Product Lead готовит обсуждение с Founder, затем компактный `work/task-12/RESULT-v1.md`, если решения и evidence достаточны; статус `done` не означает выполненные live tests, если они отдельно не проводились.
- Никаких изменений `BASE`, V1/V2, архитектуры, roadmap и продуктов без нового решения Founder.


## 6. Product Lead review (26.10.2026)

Проверено фактическое существование и прочитаны три полных Dropbox-отчёта:
- `/SkillBot/work/task-12/TASK_00012_SOURCE_RIGHTS_AND_PROVENANCE.md` — G1/G2/G5, Technical Feasibility Analyst;
- `/SkillBot/work/task-12/TASK_00012_CLAUDE_WEB_JOURNEY.md` — G4/G6, Solution Architect;
- `/SkillBot/work/task-12/TASK_00012_CLAUDE_CODE_TECHNICAL_PROOF.md` — G3, Engineering Lead.

Все отчёты содержат `CONTEXT_REFRESH_COMPLETE`, версии и SHA, и согласованную границу `DOC-VERIFIED / NOT EXECUTED`. Существенных противоречий между результатами не выявлено.

**Главные выводы:** текущие коммерческие права на многоарендный SaaS для SkillsMP требуют письменного уточнения; Skills.sh API документирует Vercel OIDC, допуск независимого SaaS не доказан; TFA подтвердил read-only происхождение и Apache-2.0 `anthropics/skills/skills/discernment-nudge/SKILL.md` на уровне конкретного Git blob, но не испытал его безопасность/исполнение; Claude Platform workspace API нельзя приравнивать к consumer claude.ai write; Claude Web ZIP import и Claude Code local project-scoped Skill документированы, но тесты отсутствуют.

**Рекомендация Product Lead для обсуждения:** сначала ограниченный Claude Web user journey proof для одного разрешённого образца с native upload/read-back и честным пользовательским подтверждением; отдельно локальный Claude Code project-scoped discovery proof; параллельно подготовленные вопросы к операторам каталогов. Любые обращения к операторам, account writes, действия с тестовым устройством, платные операции и конкретные live tests — только после отдельного согласования scope Founder. Следующий шаг — Founder discussion, после чего зафиксировать результат в `RESULT-v1.md`; исследовательскую задачу до решения оставить в `review`.


## 7. Завершение TASK-00012 (26.10.2026)

Три полных отчёта фактически прочитаны и сохранены в Dropbox Working Space. Компактный принятый результат и решение Founder опубликованы в `work/task-12/RESULT-v1.md`. Статус `done` относится **только к документальной работе**, live tests и внедрение не выполнялись.

**Позднейшее решение Founder имеет приоритет над предварительной рекомендацией раздела 6:** два отдельных дополнительных live proof сейчас не инициировать; не обращаться к операторам каталогов без конкретной практической необходимости и отдельного поручения. Не превращать неподтверждённую трактовку условий конкретных API в универсальный блокер текущего этапа. Документальные ограничения и лицензии конкретных Skills остаются предметом проверки при фактическом использовании.

Никакой новой работы техническим специалистам этим закрытием не назначается. При следующем поручении Product Lead включает ссылки на `RESULT-v1.md`, текущую BASE и связанные решения в Context Refresh. Отдельные чаты не синхронизируются автоматически. Полные отчёты и папка `/SkillBot/work/task-12/` сохраняются.
