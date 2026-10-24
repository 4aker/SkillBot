# SkillBot — задачи

Product Lead регистрирует задачи здесь. ID вида `TASK-NNN` уникален в рамках SkillBot и не используется повторно.

| ID | Цель | Исполнитель | Статус | Результат |
| --- | --- | --- | --- | --- |
| [TASK-001](task-001/README.md) | Проверить реализуемые механизмы поиска, проверки и подключения Skills | Technical Feasibility Analyst | done | `/SkillBot/work/TASK-001/TASK-001_TECHNICAL_FEASIBILITY.md` (Dropbox) |

Статусы: `todo`, `in_progress`, `review`, `done`, `blocked`.

Агент читает исходные документы непосредственно из GitHub и указывает использованный commit SHA в результате. Рабочие материалы задачи размещаются в Dropbox: `/SkillBot/work/TASK-NNN/` (папка создаётся при необходимости). Рабочие результаты остаются в Dropbox; в GitHub фиксируются статус и путь к результату.

Каждая задача хранится в `work/task-NNN/README.md`; её постоянные специфичные исходные материалы — в `work/task-NNN/source/`. Рабочие материалы и результаты до приёмки — в Dropbox `/SkillBot/work/TASK-NNN/`. Статус `review` означает, что результат получен, но ещё не принят.
