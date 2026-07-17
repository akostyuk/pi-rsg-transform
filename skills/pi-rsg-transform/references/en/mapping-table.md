# Mapping Table: pi-rsg artifacts → SDD / CDD sections

This table describes how each pi-rsg artifact is transformed into SDD and CDD sections.

---

## 1. pi-rsg Source Data

| pi-rsg File | Content | Confidence Labels |
|-------------|---------|-------------------|
| `final/01-modules-overview.md` | Modules table (exhaustive) | 🟢/🟡/🔴 per row |
| `final/02-entities.md` | Entities table (models/structs/types) | 🟢/🟡/🔴 per row |
| `final/03-actions.md` | Actions table (controllers/handlers/endpoints) | 🟢/🟡/🔴 per row |
| `final/04-data.md` | Data table (DB schema/migrations) | 🟢/🟡/🔴 per row |
| `final/05-dependencies.md` | Dependencies table (gems/pip/npm) | 🟢/🟡/🔴 per row |
| `final/06-diagrams.md` | Mermaid diagrams (ER, module dep, sequences) | — |
| `final/07-flows.md` | Per-use-case sequences (optional) | 🟢/🟡/🔴 per row |
| `final/08-cross-cutting.md` | Cross-cutting concerns (auth/logging/transactions) | 🟢/🟡/🔴 per row |

Metadata:
- `inventory.json` — inventory units with `covered_by` references to chapters
- `wbs.json` — WBS chapters with `assigned_inventory_ids`
- `questions.json` — unresolved questions from Question Bank

---

## 2. Mapping: pi-rsg → SDD (System Design Doc)

| SDD Section | pi-rsg Source | How to Transform |
|-------------|---------------|------------------|
| **Overview** (3-5 sentences) | `01-modules-overview.md` + `recon-report.md` | Summarize system purpose from the modules overview table |
| **Goals** | `01-modules-overview.md` (meta) + `questions.json` [ASSUMED] | Extract from meta-comments or infer from scope |
| **Non-Goals** | `01-modules-overview.md` (meta) + `questions.json` [ASSUMED] | Infer from scope and inventory types |
| **Key NFRs** | `08-cross-cutting.md` + `questions.json` [ASK SME] | Extract from cross-cutting (performance, security) + mark [ASK SME] |
| **C4 L1 — System Context** | `06-diagrams.md` (module dep diagram) + `01-modules-overview.md` | Redraw Mermaid from module dep diagram into C4 context style |
| **C4 L2 — Containers** | `01-modules-overview.md` (modules table) + `05-dependencies.md` | Each module → container, dependencies → data flows |
| **Component Registry** | `01-modules-overview.md` (modules table) + `inventory.json` | Table: Component \| Team/Owner \| Stack \| CDD Link \| Status |
| **API Contracts** | `03-actions.md` (actions table) + `[REF: ...]` citations | For each endpoint/handler → contract with method, path, request/response schema |
| **Event Contracts** | `07-flows.md` (if present) + `03-actions.md` (publish/subscribe) | Extract event flows from sequences and action descriptions |
| **Cross-cutting Concerns** | `08-cross-cutting.md` | Auth, logging, tracing, error handling — copy + reformat into SDD sections |
| **Infrastructure** | `05-dependencies.md` + `04-data.md` (data stores) | Table: Resource \| Type \| Shared/Dedicated \| Owner/Consumer |
| **Security** | `08-cross-cutting.md` + `02-entities.md` (PII entities) | Trust boundaries, PII locations, encryption, secrets |
| **Observability** | `08-cross-cutting.md` | Metrics, logs, alerts — reformat into SDD table |
| **Build and Deployment Order** | `wbs.json` (chapter status) + `01-modules-overview.md` | Infer from dependency graph between modules |
| **Backward Compatibility** | `questions.json` [abandoned] + `[ASSUMED: ...]` markers | Mark unknown backward compatibility aspects |
| **Open Questions** | `questions.json` (open/abandoned entries) | Copy from questions.json with Q-XXX IDs |

---

## 3. Mapping: pi-rsg → CDD (Component Design Doc)

For **each component** from the Component Registry, generate a separate CDD.

| CDD Section | pi-rsg Source | How to Transform |
|-------------|---------------|------------------|
| **Header** | `inventory.json` + `wbs.json` | Component name, status (in design), author (from scope), linked SDD |
| **Overview** (3-5 sentences) | `01-modules-overview.md` (component row) + `02-entities.md` | Summarize component purpose from modules table |
| **Goals** | `01-modules-overview.md` (meta) + scope | From meta-comments or infer from module name |
| **Non-Goals** | `01-modules-overview.md` (meta) + scope | Infer from module name and inventory types |
| **System Context** | `06-diagrams.md` (module dep diagram) + SDD Component Registry | Diagram: how the component fits into the system, references to adjacent components |
| **API Contracts** | `03-actions.md` (actions for this component) + `[REF: ...]` | For each endpoint/handler of the component → full contract (method, path, request/response) |
| **Data Schema** | `04-data.md` (tables for entity inventory_ids of the component) + `[REF: ...]` | SQL DDL from data table, indexes, relationships |
| **Key Algorithms** | `02-entities.md` (entity methods/behavior of the component) + `[REF: ...]` | From entity descriptions and action descriptions linked to the component |
| **Error Handling** | `03-actions.md` (error handling in actions) + `08-cross-cutting.md` | Error codes, retry policies, edge cases |
| **Infrastructure and Dependencies** | `05-dependencies.md` (component dependencies) + `04-data.md` | External deps, data stores, SLA, behavior on unavailability |
| **Performance** | `08-cross-cutting.md` (NFR) + `[ASSUMED: ...]` markers | Load estimates, latency targets — mark [ASK SME] where data is missing |
| **Security** | `08-cross-cutting.md` + `02-entities.md` (PII) | Auth, authorization, sensitive data handling for the component |
| **Observability** | `08-cross-cutting.md` (observability section) | Metrics, logs, alerts specific to component |
| **Rollout Plan** | `wbs.json` + dependency graph | Steps: deploy component X → Y → Z, criteria per step |
| **Rollback Plan** | `04-data.md` — migrations for the component | Rollback steps, migration reversal scripts |
| **Open Questions** | `questions.json` (filtered by component inventory_ids) | Only questions relevant to this component |

---

## 4. Confidence Label Preservation

All data from pi-rsg has confidence labels:
- 🟢 **VERIFIED** — confirmed by reading source code (≥200 lines/chapter)
- 🟡 **INFERRED** — derived from indirect signals (outline mode, <200 lines/chapter)
- 🔴 **ASSUMED** — assumption based on context, requires SME confirmation

### Application Rules:
1. Each table in SDD/CDD must have a "Confidence" column
2. If data from 🟢 rows → 🟢 in SDD/CDD
3. If data from 🟡 rows → 🟡 in SDD/CDD
4. If data inferred/assumed → 🔴 in SDD/CDD
5. Sections with 🔴 must be highlighted with a warning

---

## 5. Traceability Matrix

Each SDD/CDD section must have traceability to the source pi-rsg file:

| SDD/CDD Section | pi-rsg Source |
|-----------------|---------------|
| SDD §2 Overview | `final/01-modules-overview.md` |
| SDD §3 Goals | `final/01-modules-overview.md`, `questions.json` |
| SDD §4 NFRs | `final/08-cross-cutting.md`, `questions.json` |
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
