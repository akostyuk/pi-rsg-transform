# Mapping Table: pi-rsg artifacts → SDD / CDD sections

Эта таблица описывает, как каждый артефакт pi-rsg трансформируется в разделы SDD и CDD.

---

## 1. Исходные данные от pi-rsg

| Файл pi-rsg | Содержание | Confidence labels |
|-------------|-----------|-------------------|
| `final/01-modules-overview.md` | Modules table (exhaustive) | 🟢/🟡/🔴 per row |
| `final/02-entities.md` | Entities table (models/structs/types) | 🟢/🟡/🔴 per row |
| `final/03-actions.md` | Actions table (controllers/handlers/endpoints) | 🟢/🟡/🔴 per row |
| `final/04-data.md` | Data table (DB schema/migrations) | 🟢/🟡/🔴 per row |
| `final/05-dependencies.md` | Dependencies table (gems/pip/npm) | 🟢/🟡/🔴 per row |
| `final/06-diagrams.md` | Mermaid diagrams (ER, module dep, sequences) | — |
| `final/07-flows.md` | Per-use-case sequences (optional) | 🟢/🟡/🔴 per row |
| `final/08-cross-cutting.md` | Cross-cutting concerns (auth/logging/transactions) | 🟢/🟡/🔴 per row |

Метаданные:
- `inventory.json` — inventory units с `covered_by` ссылками на chapters
- `wbs.json` — WBS chapters с `assigned_inventory_ids`
- `questions.json` — нерешённые вопросы из Question Bank

---

## 2. Mapping: pi-rsg → SDD (System Design Doc)

| Раздел SDD | Источник в pi-rsg | Как трансформировать |
|------------|-------------------|---------------------|
| **Обзор** (3-5 предложений) | `01-modules-overview.md` + `recon-report.md` | Суммаризация purpose системы из overview-таблицы модулей |
| **Цели** | `01-modules-overview.md` (meta) + `questions.json` [ASSUMED] | Извлечь из meta-comments или infer из scope |
| **Нецели** | `01-modules-overview.md` (meta) + `questions.json` [ASSUMED] | Infer из scope и inventory types |
| **Ключевые NFR** | `08-cross-cutting.md` + `questions.json` [ASK SME] | Извлечь из cross-cutting (performance, security) + отметить [ASK SME] |
| **C4 L1 — System Context** | `06-diagrams.md` (module dep diagram) + `01-modules-overview.md` | Перерисовать Mermaid из module dep diagram в C4 context style |
| **C4 L2 — Containers** | `01-modules-overview.md` (modules table) + `05-dependencies.md` | Каждый module → container, зависимости → потоки данных |
| **Реестр компонентов** | `01-modules-overview.md` (modules table) + `inventory.json` | Таблица: Component \| Team/Owner \| Stack \| CDD Link \| Status |
| **Контракты API** | `03-actions.md` (actions table) + `[REF: ...]` citations | Для каждого endpoint/handler → контракт с method, path, request/response schema |
| **Контракты Events** | `07-flows.md` (если есть) + `03-actions.md` (publish/subscribe) | Извлечь event flows из sequences и action descriptions |
| **Сквозные требования** | `08-cross-cutting.md` | Auth, logging, tracing, error handling — copy + reformat в секции SDD |
| **Инфраструктура** | `05-dependencies.md` + `04-data.md` (data stores) | Таблица: Resource \| Type \| Shared/Dedicated \| Owner/Consumer |
| **Безопасность** | `08-cross-cutting.md` + `02-entities.md` (PII entities) | Trust boundaries, PII locations, encryption, secrets |
| **Наблюдаемость** | `08-cross-cutting.md` | Metrics, logs, alerts — reformat в таблицу SDD |
| **Порядок сборки и раскатки** | `wbs.json` (chapter status) + `01-modules-overview.md` | Infer из dependency graph между модулями |
| **Обратная совместимость** | `questions.json` [abandoned] + `[ASSUMED: ...]` markers | Отметить неизвестные аспекты обратной совместимости |
| **Открытые вопросы** | `questions.json` (open/abandoned entries) | Copy из questions.json с Q-XXX IDs |

---

## 3. Mapping: pi-rsg → CDD (Component Design Doc)

Для **каждого компонента** из Component Registry генерируется отдельный CDD.

| Раздел CDD | Источник в pi-rsg | Как трансформировать |
|------------|-------------------|---------------------|
| **Заголовочная часть** | `inventory.json` + `wbs.json` | Component name, status (in design), author (from scope), linked SDD |
| **Обзор** (3-5 предложений) | `01-modules-overview.md` (строка компонента) + `02-entities.md` | Суммаризация purpose компонента из modules table |
| **Цели** | `01-modules-overview.md` (meta) + scope | Из meta-comments или infer из названия модуля |
| **Нецели** | `01-modules-overview.md` (meta) + scope | Infer из названия модуля и inventory types |
| **Контекст системы** | `06-diagrams.md` (module dep diagram) + SDD Component Registry | Diagram: как компонент вписан в систему, ссылки на соседние компоненты |
| **API-контракты** | `03-actions.md` (actions для этого компонента) + `[REF: ...]` | Для каждого endpoint/handler компонента → полный контракт (method, path, request/response) |
| **Схема данных** | `04-data.md` (таблицы для entity inventory_ids компонента) + `[REF: ...]` | SQL DDL из data table, индексы, связи |
| **Ключевые алгоритмы** | `02-entities.md` (methods/behavior сущностей компонента) + `[REF: ...]` | Из entity descriptions и action descriptions, связанных с компонентом |
| **Обработка ошибок** | `03-actions.md` (error handling в actions) + `08-cross-cutting.md` | Error codes, retry policies, edge cases |
| **Инфраструктура и зависимости** | `05-dependencies.md` (dependencies компонента) + `04-data.md` | External deps, data stores, SLA, behavior on unavailability |
| **Производительность** | `08-cross-cutting.md` (NFR) + `[ASSUMED: ...]` markers | Load estimates, latency targets — отметить [ASK SME] где нет данных |
| **Безопасность** | `08-cross-cutting.md` + `02-entities.md` (PII) | Auth, authorization, sensitive data handling для компонента |
| **Наблюдаемость** | `08-cross-cutting.md` (observability section) | Metrics, logs, alerts specific to component |
| **Rollout план** | `wbs.json` + dependency graph | Steps: deploy component X → Y → Z, criteria per step |
| **Rollback план** | `04-data.md` — migrations для компонента | Rollback steps, migration reversal scripts |
| **Открытые вопросы** | `questions.json` (filtered by component inventory_ids) | Только вопросы, относящиеся к этому компоненту |

---

## 4. Confidence Label Preservation

Все данные из pi-rsg имеют Confidence labels:
- 🟢 **VERIFIED** — подтверждено чтением исходного кода (≥200 lines/chapter)
- 🟡 **INFERRED** — выведено из косвенных признаков (outline mode, <200 lines/chapter)
- 🔴 **ASSUMED** — предположение на основе контекста, требует SME подтверждения

### Правила применения:
1. Каждая таблица в SDD/CDD должна иметь column "Confidence"
2. Если данные из 🟢 rows → 🟢 в SDD/CDD
3. Если данные из 🟡 rows → 🟡 в SDD/CDD
4. Если данные inferred/assumed → 🔴 в SDD/CDD
5. Разделы с 🔴 должны быть выделены предупреждением

---

## 5. Traceability Matrix

Каждый раздел SDD/CDD должен иметь traceability к исходному pi-rsg файлу:

| Раздел SDD/CDD | Источник pi-rsg |
|----------------|-----------------|
| SDD §2 Обзор | `final/01-modules-overview.md` |
| SDD §3 Цели | `final/01-modules-overview.md`, `questions.json` |
| SDD §4 NFR | `final/08-cross-cutting.md`, `questions.json` |
| SDD §5 C4 L1 | `final/06-diagrams.md`, `final/01-modules-overview.md` |
| SDD §6 C4 L2 | `final/01-modules-overview.md`, `final/05-dependencies.md` |
| SDD §7 Component Registry | `final/01-modules-overview.md`, `inventory.json` |
| SDD §8 API Contracts | `final/03-actions.md`, `[REF: ...]` citations |
| SDD §9 Event Contracts | `final/07-flows.md`, `final/03-actions.md` |
| SDD §10 Cross-cutting | `final/08-cross-cutting.md` |
| SDD §11 Infrastructure | `final/05-dependencies.md`, `final/04-data.md` |
| SDD §12 Security | `final/08-cross-cutting.md`, `final/02-entities.md` |
| SDD §13 Observability | `final/08-cross-cutting.md` |
| SDD §14 Deployment Order | `wbs.json`, `final/05-dependencies.md` |
| SDD §16 Open Questions | `questions.json` |
