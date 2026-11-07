# TASK-00015 / C1–C3 — неактивная QA-конфигурация

**SOURCE ONLY / ALL TESTS NOT RUN / SECURITY HOLD / NO MERGE.** Основание: [Product Lead #6705635037](https://github.com/4aker/SkillBot/pull/13#issuecomment-6705635037), полный [Engineering Lead assessment #6705484178](https://github.com/4aker/SkillBot/pull/13#issuecomment-6705484178). Не разрешает запуск, установку пакетов или изменение variables/secrets.

## Источник и чтение

Ветка `ci/task-15-c123-runtime-review` строго от C3 `901b43e06d0322140f49dd233548b8330e1917f6` (PR13); проверены remote PR HEAD/base и ancestry C2 `e8892bbf3137b8d15011e97d2199dc7475d23652`, C1 `264cb2890d2e7db4af6f03d7dc4483196210298a`. Main consulted `86a024ef9028ba63e1481a9f232c9faa7fcf59fd`; relevant governance/task files не отличаются от прочитанного checkout. Прочитаны AGENTS, полный Document Workflow, актуальные §34/task/model-policy ограничения, brief/matrix и legacy triggers, C1 helpers PR11 `f2fda99048ca6d21b5ff35e8a2f7aa3c4ef94baa`, npm scripts, C1 DB opt-in и C2/C3 test composition. Это bounded refresh, не повторная приёмка приложения.

Assignment: Codex Subscription / `gpt-6.1-sol` / High; Founder выбирает/подтверждает профиль. По прямому текущему dispatch никакого запроса/интроспекции профиля, переключения или субагентов не было. Последнее Founder UI-подтверждение в этой сессии совпало с назначением; свежую независимую интроспекцию reasoning не заявляем.

## Почему публикация не исполняет код

- Legacy [ci.yml](../../.github/workflows/ci.yml) неизменён: push только `main`/`feature/**`, PR только в `main`. Config branch начинается `ci/`, PR target — C3 feature, не main. `[skip ci]` НЕ является boundary и не требуется для безопасности этого пути.
- Новый [workflow](../../.github/workflows/c123-runtime.yml) имеет только `pull_request` opened/synchronize/reopened в точную C3 base. Нет push, dispatch, schedule, workflow_run, pull_request_target. Единственный job до runner/checkout проверяет same repo head/base, точные branch/base SHA и head SHA==`vars.C123_RUNTIME_REVIEWED_CONFIG_SHA`, непустую variable.
- Read-only GitHub variables listing перед подготовкой показал только `C1_RUNTIME_REVIEWED_CONFIG_SHA`; новая `C123_RUNTIME_REVIEWED_CONFIG_SHA` **отсутствовала**. Перед push/PR требуется повторная проверка; ничего не создавать/менять. Изначально executable job skipped. SKIPPED не PASS.
- Унаследованный C1 workflow на C3 отсутствует; зарегистрированная историческая версия разрешает только свою config ветку и C1 base, не этот PR. Перед publication сверяются remote workflow inventory и SHAs. Нельзя публиковать при неизвестном eligible trigger/gate state.
- Изменение subject/base/config инвалидирует job gate; будущий approved запуск требует нового reviewed CONFIG SHA (non-skip event), явного Founder execution approval и current Product Lead security decision. Само создание Draft PR — не разрешение gate.

## Изоляция/последовательность будущего запуска (НЕ ВЫПОЛНЕНА)

1. `ubuntu-24.04`, contents:read, immutable action commits, все checkout persist-credentials:false. Проверки exact config/subject/workflow+merge-ref provenance/bytes до dependencies. В контейнеры попадает `git archive` subject без `.git`, не host home/.env/token/socket. Config helpers read-only. Source/apps/deps/SQL неизменны.
2. Node22-bookworm и PostgreSQL17 pinned manifest digests. Digests разрешены чтением публичного Docker Registry manifest, **без pull/run**; платформа/фактический образ ещё не проверены. Будущий runner записывает RepoDigests. Docker/runner kernel, pinned action/image supply chain остаются trusted boundary; глобальное отсутствие org/repo secrets не доказано.
3. Отдельный non-root networked install container: только `npm ci --ignore-scripts`, anonymous registry, без cache/home/token. Ошибка из-за required postinstall — STOP, scripts не включать. Audit отдельный networked non-root контейнер. Эти сетевые стадии не получают CI DB credentials.
4. PostgreSQL приватная internal network, нет host port, tmpfs data, никаких retained volumes/workstation DB; TCP readiness/SELECT1 до единственного bootstrap. Раздельные synthetic admin/migrator/guest app/guest test, unchanged S0-B CI runner. QA non-root с cap-drop/no-new-privileges/PID/CPU/RAM bounds разделяет только приватный PG namespace; внешнего маршрута нет. Не передавать credentials/host mounts/GITHUB_TOKEN. Migrator credentials доступны trusted fixture harness: это не абсолютная least-privilege изоляция от злонамеренного теста. Domain grants app/test НЕ добавлены.
5. Каждый named gate сохраняет exit/status; build/spec typecheck/contracts/API/Web/C2/C3 исходные tests и C1 explicit opt-in DB. C1 JSON discovery требует ровно семь существующих DB tests с фиксированными reviewed названиями из `guest-session.postgres.spec.ts` на immutable SUBJECT `901b43e06d0322140f49dd233548b8330e1917f6`: exact title multiset, каждый status passed, zero failed/pending/skipped, passed===total и numeric exit0 (никакого skipped PASS). Исправление C123-QA-01 устраняет ошибочное ожидание восьми, не ослабляя completeness gate. Existing C1 lifecycle/least-privilege/health harness переиспользован. DB gate — только disposable PostgreSQL17; DDL/denial в rollback/savepoints; session-only app role без domain reads/DDL/delete.
6. Audit full/prod/tree с exits/raw advisory JSON; любой full finding => HOLD, никакого allowlist/exit1 green. Audit failure не скрывает независимые QA результаты, но aggregate fail. Cutoff перед provenance/install/audit/worker commands и на async helper: **2026-11-07 21:59Z =23:59 Europe/Chisinau**, не продлён; никаких запусков после него без отдельно изменённой reviewed/security disposition.
7. Evidence: provenance/lockfile hash/images; install/audit/verification statuses; allowlisted sanitized stdout/result summaries; health identity/results; PG lifecycle logs/State. Не загружать raw env, SQL rows, Cookie/Set-Cookie/proofs, arbitrary worker-generated reports. Redaction header/token/digest/fixture и PG log statement suppression — best effort, не гарантия против malicious exfiltration. 30days, missing artifacts:error, independent exact gate list/numeric0 + raw audits; missing/NOT_RUN не могут стать green. Cleanup always после diagnostics/upload.

## Известные обязательные gaps — aggregate намеренно НЕ может стать PASS

На exact subject существуют C2 scripted owner/Nest tests и C3 standalone HTTP/parser/cookie/conditional tests, но **нет**:

- `c3-vite-proxy`: исполняемого fixed Vite proxy negative test (реальная relay/Host/Origin/cookie/no-cache проверка);
- `c2-real-owner-sql`: real PostgreSQL owner/parent/foreign/unknown C2 integration и digest-lock interleavings C2↔C1;
- `c3-real-db-http`: C3 real lifecycle HTTP composition против PostgreSQL, вместо scripted committed receipts.

Эти три обязательных gate явно `NOT_RUN_MISSING_REVIEWED_TEST` в [verify](../../.github/c123-runtime/verify.mjs); [aggregate](../../.github/c123-runtime/aggregate.mjs) требует numeric0 каждого. Нельзя удалять gaps из required list или выдать C1 SQL success за C2/C3 SQL proof. Добавление таких integration tests не необходимо для discovery существующих тестов, поэтому по текущему dispatch **не добавлено**; нужен отдельный bounded Product Lead dispatch и новый immutable subject/review, затем новый config SHA. До этого конфигурация пригодна для source review/частичной диагностики, **не полного runtime acceptance**. Это конкретный blocker, не новый architecture/research sprint.

## Текущие проверки / handoff

**ALL TESTS NOT RUN:** ни npm install/scripts, lint/typecheck/build/Vitest/contracts/Nest/HTTP, ни docker/pull/PG/DDL/grants/migrations, ни CI/Actions, browser/server/audit не исполнялись. Только чтение, Git, public manifest metadata и static file-data/diff checks. Выполнен built-in-only file-data validator:8 новых config/handoff файлов,18 совпадающих required gate names,6 существующих ссылок,3 persist-credentials:false checkout; запрещённых push/dispatch/target/secrets/socket/host-port paths не найдено. Protected application/dependency/SQL/legacy CI diff отсутствует. Staged whitespace check и exact CONFIG SHA — в Draft PR handoff. YAML/helper semantics не исполнялись и не объявлены runtime PASS. Legacy CI, production AppModule/endpoints, C1/C2/C3 source, deps и SQL неизменны.

Независимый Engineering Lead exact CONFIG SHA/source-security review обязателен. До любой variable update/approved event — отдельное affirmative Founder execution approval с config+subject SHA, fixture scope и current Product Lead disposition по tooling criticals/expiry. Исторические2critical/8moderate не исправлены, prod0 не снимает HOLD. Никакого self-approval/merge/D–H/deploy/следующей задачи. После handoff STOP.

Dropbox connector отсутствует; Product Lead должен сохранить substantial context/evidence в существующем `/SkillBot/work/task-15/` и проверить retention перед приёмкой. Upload/архивация не заявлены.
