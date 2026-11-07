# TASK-00015 / C1–C3 — три integration suites, только исходники

**ALL TESTS NOT RUN / SECURITY HOLD / NO MERGE.** [Dispatch #6706055187](https://github.com/4aker/SkillBot/pull/14#issuecomment-6706055187), [accepted disposition #6706041199](https://github.com/4aker/SkillBot/pull/14#issuecomment-6706041199), [Engineering Lead #5811830581](https://github.com/4aker/SkillBot/pull/14#pullrequestreview-5811830581), [CI assessment #6705484178](https://github.com/4aker/SkillBot/pull/13#issuecomment-6705484178). Прочитаны полностью; AGENTS/governance/context recovery, brief/matrix и relevant production/test/SQL source фактически прочитаны. Это authoring, не новый source acceptance приложения.

Ветка `tests/task-15-c123-integration` строго от C3 `901b43e06d0322140f49dd233548b8330e1917f6`, C2 `e8892bbf3137b8d15011e97d2199dc7475d23652`, C1 `264cb2890d2e7db4af6f03d7dc4483196210298a`. PR14 CONFIG `8a86d34037a1549310176fb6025b024149d91b55` не меняется. Codex Subscription / `gpt-6.1-sol` / High назначен, Founder выбирает профиль; без интроспекции/вопросов/подмен/субагентов. Main consulted `86a024ef9028ba63e1481a9f232c9faa7fcf59fd`.

## Discovery: отдельные команды только для будущего approved runner

| Required gate | Test path / команда | Фиксированный inventory |
|---|---|---|
| c3-vite-proxy | `node --test --test-concurrency=1 apps/web/test/c3-vite-proxy.test.mjs` |4 |
| c2-real-owner-sql | `npm exec --workspace @skillbot/api -- vitest run src/integration/c2-real-owner-sql.spec.ts` |7 |
| c3-real-db-http | `npm exec --workspace @skillbot/api -- vitest run src/integration/c3-real-db-http.spec.ts` |7 |

Vitest tests обнаруживаются существующим API include src/**/*.spec.ts, но без opt-in skipped. Proxy node:test намеренно вне существующего Web jsdom include, отдельный gate обязателен. Future aggregate проверяет exact assertion title multiset/status passed, numeric exit0, zero failed/pending/skipped и expected total **4/7/7**, не только exit0. Titles фиксированы непосредственно в test files (без parameterized declarations), приведены ниже. Ни один suite не executed в этом dispatch.

### c3-vite-proxy — actual Vite/HTTP, не mocked config
- proxy relays methods path Host Origin and synthetic cookie without forwarded injection
- proxy preserves query for authoritative denial and does not proxy prefix lookalikes
- proxy does not cache conditional session responses and relays origin/forwarded denials
- proxy fails closed when loopback upstream is unavailable without stale success or cookie

Actual Vite config загружается без override proxy/host/target; HTTP fixture слушает только127.0.0.1:3000, Vite только5173. Host/Origin/cookie/Set-Cookie/method/path/no-cache/conditional/proxy boundary/upstream failure проверяются реальным HTTP. Query передаётся неизменённым для authoritative API denial, не silently stripped. Upstream в этом suite — явно синтетический Node HTTP handler, не C3 auth implementation; actual Nest+SQL проверяет отдельный suite. Это не browser/SameSite proof. Порты должны быть свободны, никакого kill чужого процесса/авто-next-port.

### c2-real-owner-sql — actual C1 resolver/C2 guard/service/repository SQL
- real owner SELECTs authorize own four resource chains and reveal only authorized boolean
- foreign unknown and parent substitutions return indistinguishable404 without unscoped fallback
- owned A cannot authorize foreign guest_sessions SQL table owner or callback escapes
- actual ACLs keep guest runtime domain-blind and probe narrowly locked without DDL or domain writes
- guard-authenticated context becomes invalid after real C1 rotate revoke or server expiry
- digest lock waiter observes committed expiry or changed digest then rolls back without COMMIT
- C1 revoke waits behind C2 digest lock and cannot resurrect or bypass current credential

Seed существующих domain tables, не новые tables/repos. Никаких D–G mutations: C2 `write-check` только authorization SELECT, поэтому future business write coverage **NOT IMPLEMENTED**, не выдаётся за доказанный rollback доменной записи. Проверяются parent predicates/foreign unknown404/guest SQL escape + unchanged foreign row, ACL42501, real C1 lifecycle. Race observation pg_blocking_pids вместо sleep. Query-forwarding wrappers выполняют настоящий SQL, widening timeout только для observation (не production timeout proof), C1 revoke serialization и expiry/changed digest wait/rollback. Подмена digest setup-ролью моделирует committed rotation before waiter; полный C1 rotate race уже в существующем C1 suite.

### c3-real-db-http — actual standalone Nest/C1/PG17
- real bootstrap current rotate revoke preserve owner expiry and commit-backed cookie state
- real expired revoked unknown and no-cookie requests never recreate or clear credentials
- real auth Origin CSRF Host active-create and parser failures deny without DB mutation
- real concurrent rotate and revoke have one winner with no stale Set-Cookie or resurrection
- real advisory lock contention returns bounded429 with no allocation or cookie
- real COMMIT barrier withholds response until visible commit and SQL failure returns503 rollback
- aborted raw body allocates no row and does not poison the next authenticated connection

Сначала actual SessionTransportModule.forDisposableTest с unchanged DB factory и real service/repository, no AppModule. bodyParser:false, explicit loopback ephemeral listener. Commit barrier/fault case подменяет **только DbService connection facade**, не service/receipts/query results: все statements доходят до PG, barrier задерживает COMMIT, fault вызывает actual PG division-by-zero в транзакции и repository ROLLBACK. Проверяет невидимость uncommitted row/отсутствие раннего HTTP response, committed row перед получением cookie и no partial row/cookie503. Rollback/body/locks SQL не заглушены. Abort fixture — transport feasibility smoke; exhaustive parser framing/slowloris/browser ordering остаются отдельно scoped runtime requirements, не false coverage.

## Fixture contract — только будущие separately authorized disposable SQL

Ни SQL/роль/grants ниже, ни тесты сейчас НЕ выполнялись. Нужен fresh isolated PostgreSQL17 после unchanged baseline migration; DB **skillbot_s0_ci**, host127.0.0.1 port5432 внутри private container namespace. C123_INTEGRATION_TEST=DISPOSABLE_CI, CI=true, GITHUB_ACTIONS=true, PGUSER=s0_guest_app, PGPASSWORD=s0_guest_app_fixture_only; иной requested environment throw до pool/server. Никакого auto-env spoofing/.env/native-dev fallback. Все3 suites требуют opt-in, default skip не PASS.

Existing synthetic migrator/app grants из C1 остаются. Отдельно fixture authority будущего runner создаёт **s0_c2_probe** LOGIN с synthetic `s0_c2_probe_fixture_only`, NOSUPERUSER/NOCREATEDB/NOCREATEROLE/NOREPLICATION/NOBYPASSRLS, CONNECT только skillbot_s0_ci; мигратор выдаёт:

```sql
GRANT USAGE ON SCHEMA skillbot_s0 TO s0_c2_probe;
GRANT SELECT ON skillbot_s0.guest_sessions,
  skillbot_s0.journeys, skillbot_s0.consent_receipts,
  skillbot_s0.attempts, skillbot_s0.evidence_records TO s0_c2_probe;
GRANT UPDATE (id) ON skillbot_s0.guest_sessions TO s0_c2_probe;
```

UPDATE(id) нужен PostgreSQL SELECT FOR UPDATE; **не** table-wide UPDATE и не право изменять digest/revoke. Приложение s0_guest_app остаётся guest-only SELECT/INSERT/UPDATE, без domain grants; probe не является будущим runtime role и не доказывает RLS. No PUBLIC membership/DDL/delete/outbox/migration_history permissions. Dedicated migrated setup identity создаёт только synthetic fixtures в existing tables. Убедиться в ACLs/identity до positives; runtime/test role не schema owner. Setup role имеет доверенные broader права, абсолютной sandbox isolation от злонамеренных тестов не заявляется.

Существующие trigger/FK не выключать; никакого schema/grants mutation из test bodies. Setup seed через migrator, нет clean/delete/TRUNCATE/down. Не менять fixtures предыдущей suite. Для c3-real-db-http необходим **fresh empty guest_sessions** (asserted precondition), поэтому запускать его первым до C1/других allocating suites либо в отдельном fresh disposable DB instance; это future runner ordering/lifecycle change с отдельным review. Затем c2, затем C1: C2 sessions имеют created_at на120s раньше, не съедают bootstrap rolling budget; total cap не отключается. SeedChain использует fixed immutable target ON CONFLICT, unique random domain IDs. В teardown close servers/contexts/pools, release blocker before waiting, whole disposable container удаляется только future runner lifecycle; не persistent resets.

## CI handoff / стоп

PR14 оставлен неизменным: он pin old subject и три NOT_RUN gaps. После independent exact-SHA review tests требуется отдельный config dispatch: новый exact subject+reviewed CONFIG SHA/base/gate, precise three paths/inventories, scoped fixture role и ordering fresh DB, evidence sanitation/strict discovery. Нельзя включать variable или переиспользовать старый CONFIG как разрешённый запуск.

Выполнен built-in-only static file-data check:5 additive test/handoff files,18 фиксированных test declarations (4/7/7),18 существующих relative imports, все test titles отражены здесь; tracked diff от C3 отсутствовал до staging. Staged whitespace/scope check перед commit. Это не syntax/typecheck или test PASS. Application/deps/schema/CI/production routes/UI unchanged. **ALL TESTS NOT RUN**, включая syntax/typecheck/lint/Nest/Vite/HTTP/PG/CI/audit. Historical2critical/8moderate unresolved; cutoff **2026-11-07 23:59 Europe/Chisinau** не продлён, execution требует current security disposition и explicit Founder exact-SHA consent. Независимый Engineering Lead source/security review обязателен; self-PASS/merge/следующая задача запрещены. Dropbox connector недоступен; Product Lead сохраняет substantive evidence в existing `/SkillBot/work/task-15/`, upload не заявлен. STOP после handoff.
