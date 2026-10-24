# TASK-001 — AI Platform Integration Feasibility

**Исполнитель:** Technical Feasibility Analyst  
**Дата проверки официальных источников:** 2026-10-24  
**Статус:** Research Handoff — desk verification complete; platform E2E tests not run  
**Адресат:** Product Lead  
**Продуктовые границы:** DEC-009–DEC-013, включая равноприоритетные A (найти/подобрать) и B (проверить/подключить); без выбора MVP, архитектуры, первой платформы или обязательной регистрации.

## 1. Канонический контекст, прочитанный непосредственно из GitHub `4aker/SkillBot`, ref `main`

| Путь | Git blob SHA |
|---|---|
| `work/TASK-001.md` | `d07724eae020e1d44d827bee9e418b701106b3b9` |
| `agents/roles/AGENT_TECHNICAL_FEASIBILITY.md` | `aa0bfda71e13beef2686b54b48a13258bfb72a5f` |
| `project-docs/governance/DOCUMENT_WORKFLOW_PROTOCOL.md` | `abf42d109c266d8db4d17f604550c8d4fe866b96` |
| `project-docs/product/PRODUCT_VISION.md` | `589ab502cc9b4757a98c03569ea7388b39cffe7e` |
| `project-docs/product/PRODUCT_DISCOVERY.md` | `8fd4bc2b6daf7a47cd5a837c91c6d04286740ff0` |
| `project-docs/product/PRODUCT_DISCOVERY_SYNTHESIS.md` | `332ca9a1c14d5495420ee690f0fe55282b87b43f` |
| `project-docs/product/SKILLBOT_DECISIONS_CLEAN.md` | `3aa97939ffab672b662464f4a321ed460da712dc` |
| `project-docs/product/PRODUCT_TEAM_WORKFLOW.md` | `7a9aeaad8cd785de52f7dfb5d6b36b0a49591d96` |
| `project-docs/product/PRODUCT_RESEARCH_PLAN.md` | `8e07819acbf714d9cc5aa214a385b108f3126fa9` |
| `work/README.md` | `71a975896485de7552de975795e8c65f2273a32c` |

**TF-001:** отдельный канонический отчёт TF-001 в дереве GitHub `main` не обнаружен. Использован только утверждённый синтез Cycle 1 с ограничениями TF-001; непроверенные детали старого исследования не перенесены в качестве фактов.

## 2. Главное техническое различие

- **A — найти/подобрать:** возможно как *read-only* pipeline: запрос/ссылка → получение доступных метаданных и `SKILL.md` → сопоставление описания с задачей → ранжирование с объяснением доказательств и пробелов. Наличие универсального публичного индексного API Skills **не подтверждено**. GitHub search/contents — возможный конкретный источник, но охват неполон и зависит от прав, индексации и лимитов. Каталоги могут предоставлять UI, не API.
- **B — проверить/подключить:** проверка содержимого архива или репозитория возможна **до** установки; фактическое подключение определяется платформой, типом аккаунта, поверхностью и разрешениями. Для локальных IDE/CLI нужна запись в разрешённую файловую систему, доступная только при локальном агенте/подтверждённом исполнителе или действиях пользователя. Внешний Telegram/Web сам по себе не имеет таких полномочий. Облачные UI-импорты не равны публичному API удалённой установки.
- **Три независимых результата:** (1) *package valid* — структура/политика проверены; (2) *installed and discoverable* — целевая среда подтвердила обнаружение; (3) *useful outcome* — контрольная пользовательская задача выполнена. Ни один предыдущий статус не доказывает следующий.

## 3. Implementation Feasibility Matrix

Легенда: **D** — подтверждено документацией, **P** — проверено практически в целевой AI-среде, **H** — гипотеза, **U** — недоступно или не подтверждено. Уровень уверенности относится к механизму в документации, **не** к end-to-end интеграции SkillBot. На 2026-10-24: **P = 0** для всех целевых платформ.

| Платформа / поверхность | Операция | Подтверждённый механизм и ограничения | Возможное действие SkillBot | Статус / уверенность | Нужен тест | Источник |
|---|---|---|---|---|---|---|
| Cross-platform / внешние источники | A1: обнаружение | Репозитории с `SKILL.md` и доступным содержимым — исследуемый источник; универсальный API всех Skills не установлен. | Искать по доступным репозиториям/каталогам; показывать происхождение и неполноту охвата. | H / medium | T0: 10 реальных результатов | [S1], [S2] |
| Cross-platform / ZIP, Git | A2: извлечение метаданных | Стандарт Agent Skills: директория, `SKILL.md`, обязательные `name` и `description`, опциональные `compatibility`, scripts/references/assets. Стандарт не гарантирует корректность кода. | Разбирать архив/URL в карантине; извлекать frontmatter, зависимости, инструменты, потенциальные риски. | D / high (формат); H (автоматическая оценка) | T0, T1 | [S1] |
| ChatGPT / ChatGPT UI | A: обнаружение | В поддерживаемых рабочих пространствах Skills доступны через Plugins → Skills; общедоступного каталога произвольных сторонних Skills с полным API не подтверждено. | Сопоставлять внешние метаданные; явно отмечать доступность конкретному аккаунту как unknown. | D / high (UI); U (public index API) | T4 | [S3] |
| ChatGPT / ChatGPT UI | B1: совместимость | Skills доступны **eligible Business, Enterprise, Healthcare, Edu**, зависят от workspace settings; Skills не тождественны Plugins/GPTs/MCP. | Проверить наличие формата, предупредить об eligibility и политике workspace. | D / high | T4 | [S3], [S4] |
| ChatGPT / ChatGPT UI | B2: подключение | UI: Plugins → Skills → Create → Upload from computer; сканирование, Needs Review/Blocked. Внешний произвольный SkillBot не получает от этого право удалённой установки в пользовательский ChatGPT. | Подготовить проверенный пакет и инструкцию/передачу файла; автоматический внешний install **не подтверждён**. | D / high (UI); U (remote API) | T4 | [S3] |
| ChatGPT / ChatGPT UI | B3: подтверждение | После сканирования Skill доступен в списке; фактическое использование требует контрольного запроса и наблюдения результата. | Просить пользователя подтвердить UI-статус; провести безвредную smoke-task. | D / medium (UI); H (E2E) | T4 | [S3] |
| OpenAI API / Responses hosted shell (отдельная поверхность!) | B: API attach | `/v1/skills` принимает zip/multipart, версии монтируются в hosted shell; это **не** API установки в персональный ChatGPT UI или Codex. | Рассматривать лишь для собственного API-controlled runtime, если отдельно утверждён; не переносить API-полномочия на ChatGPT. | D / high | Только при соответствующей задаче | [S5] |
| Claude / claude.ai web/desktop | A: обнаружение | Customize → Skills показывает доступные/включённые Skills; внешний всеобщий API поиска Skills не подтверждён. | Внешний поиск/объяснение происхождения, не заявлять доступ к аккаунту без подключения. | D / high (UI); U (API) | T3 | [S6] |
| Claude / claude.ai web/desktop | B1: совместимость | ZIP с корневой папкой Skill и `SKILL.md`; нужны доступность Skills и code execution; ограничения плана/организации и валидности ZIP. | Локальная проверка структуры, имени, запрещённых операций, зависимостей; объяснить ограничения. | D / high | T3 | [S6], [S7] |
| Claude / claude.ai web/desktop | B2: подключение | Customize → Skills → Create skill → Upload skill (ZIP); пользовательский UI, не подтверждён удалённый API установки в чужой аккаунт. | Подготовить ZIP и guided import; явные пользовательские действия. | D / high (UI); U (remote API) | T3 | [S6] |
| Claude / claude.ai web/desktop | B3: подтверждение | Skill виден и включён в Customize → Skills; реальный запуск нужно проверить контрольной задачей. | Отдельно зафиксировать uploaded/enabled и successful invocation. | D / high (UI); H (E2E) | T3 | [S6] |
| Claude Code / terminal IDE | A: обнаружение | Claude Code читает Skills из локальных personal/project/plugin каталогов, в том числе из аккаунта claude.ai при поддерживаемом sync. | Выявить target scope; подготовить пути и проверку конфликтов. | D / high | T2 | [S8] |
| Claude Code / terminal IDE | B1: совместимость | `SKILL.md`, frontmatter; расширения Claude Code могут не работать в других Agent Skills клиентах; зависимости, shell-tools и trust требуют отдельной проверки. | Проверить структуру, vendor-specific поля, scripts, OS/tools. | D / high (формат); H (behavior) | T2 | [S8], [S1] |
| Claude Code / terminal IDE | B2: подключение | Project `.claude/skills/<name>/SKILL.md`, personal `~/.claude/skills/<name>/SKILL.md`; возможны плагины и sync claude.ai. Sync только для поддерживаемой авторизации/версии; не эквивалентно внешнему remote write. | Выдать scoped package/инструкцию; локальное копирование только после явного разрешения через уполномоченный локальный канал. | D / high (paths); H (SkillBot local action) | T2 | [S8] |
| Claude Code / terminal IDE | B3: подтверждение | Проверка `/skills`, фактический вызов `/skill-name` и harmless output; при sync проверить origin `claude.ai sync`. | Собирать явное свидетельство discoverability и результат тестового вызова. | D / high (menu); H (end-to-end) | T2 | [S8] |
| Codex / CLI/IDE | A: обнаружение | Codex сканирует `.agents/skills` в цепочке каталогов проекта, пользовательские/админские locations; не существует подтверждённого единого API установки в Codex пользователя. | Найти Skills по доступным Git-источникам, выбрать project/user scope. | D / high (paths); U (remote API) | T2 | [S9] |
| Codex / CLI/IDE | B1: совместимость | Agent Skills формат и окружение shell/IDE; frontmatter валидность недостаточна для успешного выполнения. | Проверка структуры, инструкций, scripts и зависимостей. | D / high (формат); H (behavior) | T2 | [S9], [S1] |
| Codex / CLI/IDE | B2: подключение | Репозиторий `.agents/skills/<name>/SKILL.md`; локальная запись в проект/профиль пользователя требует локального доступа и согласия. | Подготовить каталог/архив; guided copy или будущий authorised local helper (гипотеза). | D / high (path); H (remote action) | T2 | [S9] |
| Codex / CLI/IDE | B3: подтверждение | Codex обнаруживает обновления Skills; при отсутствии — перезапуск. Нужен контрольный запуск задачи. | Проверка видимости Skill и отдельная проверка полезного действия. | D / medium (reload); H (E2E) | T2 | [S9] |
| Cursor / IDE | A: обнаружение | Cursor обнаруживает Skills в `.cursor/skills/`, `.agents/skills/`, personal paths и совместимых Claude/Codex каталогах. | Проверить наличие и расположение; различать project/local/cloud scope. | D / high | T2 | [S10] |
| Cursor / IDE | B1: совместимость | `SKILL.md` и frontmatter; поле `paths`/nested scoping; выполнение зависит от инструментов и окружения. | Анализ совместимости и области видимости, security review. | D / high (format); H (behavior) | T2 | [S10] |
| Cursor / IDE | B2: подключение | Project `.cursor/skills/<name>/SKILL.md` или `.agents/skills/...`; personal `~/.cursor/skills/`; Cloud Agents используют sync **только** `~/.cursor/skills/` при настройке, или project skills в repo. | Guided placement; удалённый Web/Telegram не записывает на пользовательский диск без локального компонента/разрешения. | D / high (paths/sync); H (SkillBot remote action) | T2, T5 | [S10] |
| Cursor / IDE | B3: подтверждение | Skill вызывается `/name` или `@name`; для Cloud Agents отдельно проверить sync и фактический запуск. | Проверить local recognition, harmless invocation, затем отдельно cloud visibility. | D / high (UI); H (E2E) | T2, T5 | [S10] |

**Важно:** документация OpenAI API Skills [S5] демонстрирует программную загрузку *в API-managed environment*. Перенос этого вывода на личный ChatGPT или Codex был бы неверным. Аналогично MCP connection/Plugin — самостоятельная интеграционная сущность, а не подтверждённый канал записи произвольного Skill.

## 4. Практически применимая проверка ZIP/URL: минимальный контрольный список

1. **Source:** точный URL/commit/release и источник лицензии; у ZIP — provenance unknown до подтверждения.
2. **Package:** защититься от zip-slip (`../`), symlinks, decompression bombs, чрезмерных размеров и количества файлов; не исполнять scripts при первичном чтении.
3. **Schema:** найти один ожидаемый `SKILL.md`, YAML frontmatter, `name`/`description`, совпадение имени папки и vendor-specific требований.
4. **Compatibility:** определить target product + surface + plan/permissions + OS + shell/tools/network + scripts + paths + vendor-specific extensions; неизвестное не трактовать как совместимость.
5. **Security:** проверить запросы секретов, внешние endpoints, destructive commands, prompt-injection и скачивание исполняемого кода; статический анализ не даёт гарантии безопасности.
6. **Install plan:** вернуть разрешённый механизм: guided UI import, guided local placement, account sync, либо `unsupported/unknown`; перед записью — согласие.
7. **Proof:** записать отдельно `package checked`, `skill visible`, `skill invoked`, `user task succeeded`.

## 5. Три end-to-end сценария (известные и неизвестные шаги)

### E1 — A: «Нужен Skill для моей задачи» → Codex/Claude Code local

**Вход:** описание задачи + целевая среда/поверхность. **Подтверждённая часть:** искать публичные Git-репозитории и получать доступные `SKILL.md`, оценивать name/description, читать скрипты и зависимости; для Codex/Claude Code задокументированы пути project Skills [S8][S9]. **Гипотеза:** подбор будет качественным и покрывать достаточное число Skills. **Подключение:** user-guided placement в project folder, без удалённого доступа SkillBot к устройству. **Подтверждение:** skill виден в CLI/IDE, выполняет безопасную тестовую задачу. **Неизвестно:** recall поиска, UX стоимость ручных шагов, vendor-specific incompatibilities, реально наблюдаемый запуск.

### E2 — B: «Вот ZIP, подключи к Claude» → Claude web/desktop

**Вход:** предоставленный ZIP + подтверждённый target Claude account. **Проверка:** безопасно извлечь структуру, frontmatter, references/scripts, риски и ограничения; не исполнять содержимое. **Подключение:** пользователь выполняет Customize → Skills → Create → Upload ZIP и включает Skill, если разрешено настройками. **Подтверждение:** запись в списке + контрольная harmless задача с заранее известным результатом. **Неизвестно:** аккаунт/политика конкретного пользователя, ошибка импорта, фактический вызов; удалённая установка сторонним сервисом не подтверждена. [S6][S7]

### E3 — B: «Вот ссылка, подойдёт ли для Cursor Cloud?»

**Вход:** ссылка на repo/Skill, цель Cursor Cloud Agents. **Проверка:** read-only fetch pinned commit, manifest/scripts, tools, network и cloud scope. **Подключение:** project skill в репозитории или personal skill `~/.cursor/skills/` с явно включённым Sync Skills for Cloud Agents; синхронизация `~/.agents/skills/` не эквивалентна. **Подтверждение:** отдельно проверить доступность и выполнение в Cloud Agent, а не только local Cursor. **Неизвестно:** policy организации, версии, сроки синхронизации, фактическое поведение cloud worker. [S10]

## 6. Только блокирующие неопределённости и минимальные эксперименты

| ID | Блокирующая неопределённость | Минимальный тест / pass condition | Приоритет |
|---|---|---|---|
| T0 | Можно ли для сценария A получить достаточно структурированных, проверяемых кандидатов без proprietary API каталога? | 10 Skills из минимум 2 доступных источников; у каждого записать URL+commit/version, name/description, полный `SKILL.md`, ограничения и долю неполных метаданных. Pass: ≥8/10 можно проверить статически; **не** доказательство качества подбора. | P0 |
| T1 | Насколько надёжно определить совместимость/опасные зависимости без исполнения? | 3 тестовых ZIP: валидный, несовместимый по инструментам, опасный (только безвредные маркеры, без запуска). Pass: корректно различить supported/conditional/unknown и не исполнить скрипты. | P0 |
| T2 | Реально ли пройти локальный install→discovery→smoke в Codex, Claude Code и Cursor без системного доступа стороннего сервиса? | Один минимальный harmless Skill, отдельные чистые project directories и CLI/IDE sessions; записать шаги, права, видимость, invocation, output. Pass: по каждой платформе фиксируются оба подтверждения и число ручных действий. | P0 |
| T3 | Работает ли guided ZIP import в Claude web/desktop для допустимого аккаунта? | Test account, minimal ZIP, UI import, enabled, harmless invocation; задокументировать blockers и политику. | P1 |
| T4 | Доступен ли ChatGPT Skills UI/import в целевом типе workspace и есть ли легитимный внешний API установки? | Eligibility matrix + UI test на подходящем workspace; отдельно проверить официальную API документацию. Pass: подтверждён UI flow; если external API не найден, пометить unsupported/not documented, не изобретать. | P1 |
| T5 | Синхронизируется ли Cursor personal Skill в Cloud Agent и где граница? | `~/.cursor/skills` + sync toggle + Cloud Agent harmless invocation; сравнить `~/.agents/skills`. | P1 |

**Приоритет первых тестов:** T0 + T1 дают основу для **обоих** равноприоритетных A/B без прав на установку; T2 проверяет конкретную достижимость B на локальных средах. Это приоритет *экспериментов*, не выбор первой платформы или MVP. T3/T4/T5 зависят от доступности аккаунтов/окружения. Никакие T0–T5 в рамках этого desk study **не запускались**.

## 7. Риски, альтернативы, доказательная дисциплина

- **Security:** сторонний Skill — недоверенные инструкции и потенциальный исполняемый код; неизвестная лицензия, вредоносные зависимости и exfiltration остаются блокерами безопасного импорта. OpenAI прямо предупреждает о prompt injection и write/high-impact actions [S5].
- **Search coverage:** публичные репозитории не равны всем Skills; каталоги могут не иметь доступного API; не обещать полноту.
- **Surface drift:** одна и та же платформа меняет функции по плану, версии, desktop/cloud; для Claude Code sync нужны конкретные версии и auth [S8].
- **No silent privilege escalation:** OAuth/связь с Telegram не даёт право на local filesystem; согласие на подключение и согласие на установку различны.
- **Alternative:** когда автоматическая установка недоступна, пользовательский guided import — реальный сценарий B, но ценность сокращения сложности требует UX-валидации.
- **No false success:** копирование файла, загрузка ZIP или появление в меню не подтверждает выполнение полезной задачи.

## 8. Источники — официальные, просмотрены 2026-10-24

- [S1] Agent Skills Specification: https://agentskills.io/specification
- [S2] GitHub REST Search documentation: https://docs.github.com/en/rest/search/search (источник для проверки доступности поиска; реальный поиск каталога T0 не выполнялся).
- [S3] OpenAI, Skills in ChatGPT: https://help.openai.com/en/articles/20001066-skills-in-chatgpt
- [S4] OpenAI, Skills vs MCP Plugins: https://developers.openai.com/plugins/concepts/skills
- [S5] OpenAI, Skills API, uploaded/versioned hosted execution and safety: https://developers.openai.com/api/docs/guides/tools-skills
- [S6] Anthropic, Use skills in Claude: https://support.claude.com/en/articles/12512180-use-skills-in-claude
- [S7] Anthropic, Create custom skills: https://support.claude.com/ru/articles/12512198-как-создавать-пользовательские-навыки
- [S8] Anthropic, Claude Code Skills: https://code.claude.com/docs/en/skills
- [S9] OpenAI, Codex Build skills: https://learn.chatgpt.com/docs/build-skills (redirect from https://developers.openai.com/codex/skills)
- [S10] Cursor, Skills: https://cursor.com/help/customization/skills and https://cursor.com/docs/skills

**Уверенность:** высокая — документированные пути импорта/каталоги; средняя — предполагаемая проверка совместимости статическим анализом; низкая/unknown — сквозной SkillBot E2E, полнота поиска и внешний remote install. Прямых практических тестов платформ не было.

## 9. Handoff / решение не принимается

**Установлено:** реализуемые ограниченные маршруты A (read-only discovery + metadata inspection) и B (static validation + platform-specific guided install + explicit smoke confirmation). **Не установлено:** качество подбора, универсальный поиск, безопасная автоматическая совместимость, remote install в чужой аккаунт или на устройство. **Рекомендация Product Lead:** разрешить T0/T1/T2 как контролируемые технические проверки; их результаты затем сопоставить с реальными пользовательскими сценариями. **Статус:** исследование завершено на уровне официальной документации; E2E validation pending.

