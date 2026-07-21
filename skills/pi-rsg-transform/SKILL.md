---
name: pi-rsg-transform
description: Transform pi-rsg artifacts into SDD (System Design Doc) and CDD (Component Design Doc) following team documentation standards. Templates are bundled with the skill.
---

# pi-rsg-transform

Transforms reverse-engineered specification artifacts from `pi-rsg` into
System Design Docs (SDD) and Component Design Docs (CDD) following the
team's documentation process.

## Usage

```
using the transform skill, generate SDD/CDD for: /path/to/.pi-rsg
```

## Setup

Install **pi-mermaid** extension for full Mermaid validation in the TUI:

```bash
pi install npm:pi-mermaid
```

After installation, enter `/reload` or restart Pi. The extension renders Mermaid diagrams as ASCII inside the TUI and uses Mermaid's parser for syntax validation.

> **Note:** Without pi-mermaid, `scripts/validate-mermaid.sh` still works — it first tries to find `pi-rsg`'s `validate-mermaid` wrapper (which includes the DOMPurify patch for Mermaid v10+). If pi-rsg is not in the tree, it falls back to a standalone validator. You lose TUI rendering and automatic parse-error notifications.

## Overview

This skill reads pi-rsg artifacts (`.pi-rsg/final/*.md`, `inventory.json`, `wbs.json`, `questions.json`)
and generates:

- **SDD** (System Design Doc) — one per scope, following bundled SDD template
- **CDD** (Component Design Docs) — one per component, following bundled CDD template

Output is saved to `artifacts/` in the current working directory, following the team's artifact organization rules:

```
artifacts/
├── SDD/
│   └── SDD-001-<scope-name>/
│       ├── CDD-001-1-<component-a>.md
│       ├── CDD-001-2-<component-b>.md
│       └── CDD-001-3-<component-c>.md
└── CDD/
    └── CDD-002-<standalone-component>.md  (if no SDD)
```

**Organization Rules:**
- `SDD` — sequential numbering: `SDD-001`, `SDD-002`, ...
- If SDD exists → all CDDs live as child files under `SDD-NNN-<name>/` with numbering `CDD-NNN-K-<component>.md`
- If SDD is absent (single team, shortened chain) → CDDs in `CDD/` with sequential numbering: `CDD-NNN-<component>.md`
- N in CDD matches the parent SDD number (if exists)

## Phases

### T0: Scope & Input Validation

**Input:** path to `.pi-rsg/` directory (user command argument)

**Steps:**

1. **Structure Validation** — verify that `.pi-rsg/` contains:
   - `goal.json` (required) — for determining scope, output_language, depth_mode
   - `final/` directory with `.md` files (required for transformation)
   - `inventory.json` (preferred, for mapping inventory → components)
   - `wbs.json` (preferred, for deployment order)
   - `questions.json` (preferred, for open questions)

2. **Scope Determination** — from `goal.json`:
   - `free_text_notes` — user may have specified scope ("transport layer", "auth subsystem")
   - `primary_reader`, `reader_action` — help determine transformation depth
   - If scope not specified — use all modules from `01-modules-overview.md`

3. **Component Registry Extraction** — from `01-modules-overview.md`:
   - Each modules table row → potential component for CDD
   - Grouping: if modules are logically related → one CDD, otherwise → separate

4. **Next Number Determination (Numbering Discovery)** — scanning `transformed/`:

   **4a. Finding next SDD number:**
   ```bash
   # Find all existing SDD files and extract numbers
   find artifacts/SDD -name "SDD-*.md" 2>/dev/null | \
     grep -oP 'SDD-\K[0-9]+' | sort -rn | head -1
   ```
   - If files found → take max number + 1
   - If no files → start with `001`
   - Format: 3 digits, zero-padded (`001`, `042`, `100`)

   **4b. Finding next CDD number (for standalone CDD without SDD):**
   ```bash
   # Find all existing standalone CDD files and extract numbers
   find artifacts/CDD -maxdepth 1 -name "CDD-*.md" 2>/dev/null | \
     grep -oP 'CDD-\K[0-9]+' | sort -rn | head -1
   ```
   - If files found → take max number + 1
   - If no files → start with `001`
   - This number is used only for CDDs without parent SDD

   **4c. Checking existing CDDs under each SDD:**
   ```bash
   # For each found SDD, check the number of child CDDs
   find artifacts/SDD -path "*/CDD-*.md" 2>/dev/null
   ```
   - Needed for determining local K-number in CDD-NNN-K-component.md
   - K = number of existing CDDs under this SDD + 1

4d. **Template Language Selection:**
   ```bash
   # Determine template language from goal.json.output_language
   LANG=$(cat .pi-rsg/goal.json | grep -o '"output_language"[[:space:]]*:[[:space:]]*"[^"]*"' | grep -o '"[^"]*"$' | tr -d '"')
   # Default to Russian if not specified
   [ -z "$LANG" ] && LANG="ru"
   ```
   - `output_language: "ru"` → use `templates/ru/sdd-template.md` and `templates/ru/cdd-template.md`
   - `output_language: "en"` → use `templates/en/sdd-template.md` and `templates/en/cdd-template.md`
   - If language not specified in goal.json → default to `ru` (Russian)

5. **T0 Result** — `scope.json`:
```json
{
  "input_pi_rsg_dir": "/path/to/.pi-rsg",
  "scope_name": "transport-layer",
  "scope_description": "Transport layer of the system: API Gateway, Message Queue, Event Bus",
  "output_language": "ru",
  "sdd_number": 2,
  "next_standalone_cdd_number": 3,
  "has_sdd": true,
  "existing_sdds": ["SDD-001-task-manager-scheduler"],
  "components": [
    {
      "name": "api-gateway",
      "module_table_row_id": "M-001",
      "inventory_ids": ["INV-012", "INV-013"],
      "cdd_file": "CDD-002-1-api-gateway.md",
      "cdd_number": 1
    },
    {
      "name": "message-queue",
      "module_table_row_id": "M-002",
      "inventory_ids": ["INV-014"],
      "cdd_file": "CDD-002-2-message-queue.md",
      "cdd_number": 2
    }
  ],
  "sdd_file": "SDD-002-transport-layer.md",
  "output_dir": "/path/to/artifacts/SDD/SDD-002-transport-layer"
}
```

**Error Handling:**
- If `final/` is empty or missing → error: "pi-rsg not completed. Run pi-rsg first."
- If no `01-modules-overview.md` → error: "Cannot determine components. Requires modules overview."

---

### T1: SDD Generation

**Input:** `scope.json` from T0 + all pi-rsg artifacts

**Transformation Steps:**

#### T1.1: System Overview
- Read `final/01-modules-overview.md` — extract module purposes
- Summarize in 3-5 sentences in the target language (from `goal.json.output_language`)
- Mark Confidence: if summary based on 🟢 rows → HIGH, otherwise → MED/LOW

#### T1.2: Goals and Non-goals
- Search in module meta-comments (`<!-- meta: ... -->`)
- If not found — infer from scope name and inventory types

#### T1.3: Key NFRs
- From `final/08-cross-cutting.md` — extract performance, security, availability
- From `questions.json` [ASK SME] — mark unresolved NFRs

#### T1.4: C4 Level 1 — System Context
- Read `final/06-diagrams.md` — extract module dependency diagram (Mermaid)
- Redraw in C4 context style:
  - External actors → `((Actor))` shapes
  - System boundary → subgraph
  - Dependencies → arrows with labels

#### T1.5: C4 Level 2 — Containers
- From `01-modules-overview.md` — each modules table row → container node
- From `05-dependencies.md` — connections between containers
- Mermaid flowchart with protocol labels (HTTP, gRPC, AMQP)

#### T1.6: Component Registry
- Table from `01-modules-overview.md`:
  | Component | Team | Stack | Design Doc | Status |
- Stack inferred from `05-dependencies.md` (package.json → Node.js, Gemfile → Ruby, etc.)
- Design Doc → link to corresponding CDD file

#### T1.7: API Contracts
- From `03-actions.md` — actions table, grouped by component
- For each action → contract:
  - Method + Path (from path column)
  - Request/Response schema (from `[REF: ...]` citations — read source code)
  - Auth requirements (from `08-cross-cutting.md`)

#### T1.8: Event Contracts
- From `07-flows.md` (if exists) — sequence diagrams, event flows
- From `03-actions.md` — actions with keywords: publish, emit, dispatch, subscribe
- Format: Topic/Channel | Producer | Consumer | Guarantees

#### T1.9: Cross-cutting Concerns
- From `08-cross-cutting.md` — copy sections: auth, logging, tracing, error handling
- Reformat into SDD sections (cross-cutting requirements)

#### T1.10: Infrastructure
- From `05-dependencies.md` — external dependencies
- From `04-data.md` — data stores (PostgreSQL, Redis, Kafka, etc.)
- Table: Resource | Type | Shared/Dedicated | Owner/Consumer

#### T1.11: Security
- From `08-cross-cutting.md` — auth, encryption, secrets
- From `02-entities.md` — PII/sensitive entities (search for "pii", "sensitive", "password", "token")
- Trust boundaries from C4 diagrams

#### T1.12: Observability
- From `08-cross-cutting.md` — metrics, logs, alerts
- Reformat into SDD table

#### T1.13: Build and Deployment Order
- Infer from dependency graph between modules (from `05-dependencies.md`)
- Topological sort → deploy order

#### T1.14: Backward Compatibility
- From `questions.json` [abandoned] + `[ASSUMED: ...]` markers
- Mark unknown aspects of backward compatibility

#### T1.15: Open Questions
- From `questions.json` — all open/abandoned entries
- Filter by scope (if inventory_ids match)

#### T1.16: File Generation
- Select template based on language from step 4d:
  - `output_language: "ru"` → `templates/ru/sdd-template.md`
  - `output_language: "en"` → `templates/en/sdd-template.md`
- Assemble all sections into `SDD-{NNN}-{scope-name}.md` using selected template
- Save to `artifacts/SDD/SDD-{NNN}-{scope-name}/SDD-{NNN}-{scope-name}.md`

---

### T2: CDD Generation (per component)

**Input:** `scope.json` from T0 (component list) + all pi-rsg artifacts

**Algorithm:** For each component in `scope.json.components`:

#### T2.1: Header Section
- Component name from scope.json
- Status: "Draft (reverse-engineered from code)"
- Linked SDD: link to `sdd-<scope>.md`
- Author: from `goal.json` or placeholder

#### T2.2: Component Overview
- From `01-modules-overview.md` — module row for this component
- Summarize in 3-5 sentences

#### T2.3: Goals and Non-goals
- From `01-modules-overview.md` (meta) + scope

#### T2.4: System Context
- From `06-diagrams.md` — module dependency diagram, highlight this component
- Diagram: how the component connects to neighbors

#### T2.5: API Contracts
- From `03-actions.md` — actions where component matches
- For each action:
  - Read `[REF: path:line]` citations for request/response schemas
  - Form complete contract

#### T2.6: Data Schema
- From `04-data.md` — tables related to component's entity inventory_ids
- SQL DDL from data table descriptions

#### T2.7: Key Algorithms
- From `02-entities.md` — entity descriptions for component's inventory_ids
- From `03-actions.md` — action descriptions related to the component

#### T2.8: Error Handling
- From `03-actions.md` — error handling in action descriptions
- From `08-cross-cutting.md` — global error policy

#### T2.9: Infrastructure and Dependencies
- From `05-dependencies.md` — dependencies for component's inventory_ids

#### T2.10: Performance
- From `08-cross-cutting.md` — NFRs, filter by component relevance

#### T2.11: Security
- From `08-cross-cutting.md` — auth/authorization for component

#### T2.12: Observability
- From `08-cross-cutting.md` — metrics/logs/alerts

#### T2.13: Rollout Plan
- Infer from dependency graph (component dependencies)

#### T2.14: Rollback Plan
- From `04-data.md` — migrations for component

#### T2.15: Open Questions
- From `questions.json` — filter by component inventory_ids

#### T2.16: File Generation
- Select template based on language from step 4d:
  - `output_language: "ru"` → `templates/ru/cdd-template.md`
  - `output_language: "en"` → `templates/en/cdd-template.md`
- Assemble all sections into `CDD-{sdd_number}-{cdd_number}-{component-name}.md` using selected template
- Save to `artifacts/SDD/SDD-{sdd_number}-{scope-name}/CDD-{sdd_number}-{cdd_number}-{component-name}.md`
- If SDD absent → `artifacts/CDD/CDD-{next_standalone_cdd_number}-{component-name}.md`
- **Important:** use `sdd_number` and `cdd_number` from `scope.json`, obtained at step T0.4

---

### T3: Cross-reference & Linking

**Steps:**

1. **SDD ↔ CDD mutual links**
   - In SDD: for each component in Component Registry → `[CDD-{sdd_number}-{cdd_number}-{component}]({cdd_file})`
   - In each CDD: `[SDD-{sdd_number}]({sdd_file})` in header section
   - **Important:** use real numbers from `scope.json`, do not hardcode

2. **Confidence Label Preservation**
   - All data from pi-rsg has Confidence (🟢/🟡/🔴)
   - In SDD/CDD add "Confidence" column to each table
   - Add legend: 🟢 VERIFIED / 🟡 INFERRED / 🔴 ASSUMED

3. **Traceability Table**
   - Link each SDD/CDD section to source pi-rsg file
   - Example: `SDD §3.2 (C4 L2) ← 01-modules-overview.md + 05-dependencies.md`

4. **Final Validation**
   - Verify all components from Component Registry have CDDs
   - Verify all links are valid (files exist)

---

### T4: Self-Check & Mermaid Validation (MANDATORY)

**After completing T3, MUST verify all mermaid diagrams.**

#### Step 1: Extract All Mermaid Blocks
```bash
# Find all ```mermaid blocks in all generated files
find artifacts -name "*.md" -exec grep -l '```mermaid' {} \;
```

#### Step 2: Validate Each Block (Full Checklist)
For each mermaid block, check ALL items:

1. **Closed fences** — every ` ```mermaid ` has closing ` ``` `
2. **No anti-pattern `state X --> Y:`** — in state diagrams: `Expired --> Queued: label`, NOT `state Expired --> Queued:`
3. **No anti-pattern `node X --> Y:`** — node declarations use parentheses/brackets, not `-->`
4. **graph / flowchart has direction** — `graph TB`, `flowchart LR`, etc. Bare `graph` without direction = error
5. **ER diagram relationships have cardinality** — `}o|--||`, `||--|{`. Bare `EntityA --> EntityB` = error
6. **No trailing colons on transition labels** — `Expired --> Queued: label` OK, `Expired --> Queued:` suspicious
7. **Edge-labels with parentheses in quotes** — `|"label (text)"|` not `|label (text)|`
8. **Node IDs — all ASCII** — no Unicode in ID positions
9. **No empty lines inside block** — all lines consecutive
10. **No <br/> tags** — use `\n` instead of HTML
11. **Special characters in labels** — `[]`, `{}`, `()` wrapped in quotes
12. **No style/classDef with colors** — `style A fill:#...` forbidden
13. **No hex/rgb/named-color literals** — `stroke:#...`, `color:#...` forbidden
14. **No ASCII-art diagrams** — only fenced mermaid blocks

#### Step 3: Fix Errors
For each found error:
1. **Edge-labels with parentheses**: `|label (text)|` → `|"label (text)"|`
2. **Unicode node IDs**: `Cyrillic[ID]` → `ID["Cyrillic"]`
3. **Empty lines**: remove all empty lines inside ```mermaid block
4. **<br/> tags**: replace with `\n`
5. **Special characters in labels**: `[dict[str, Callable]]` → `["dict[str, Callable]"]`
6. **Bare graph without direction**: `graph` → `graph TB` (or LR/TD/RL)
7. **state X --> Y anti-pattern**: `state Expired --> Queued:` → `Expired --> Queued: label`
8. **ER without cardinality**: `EntityA --> EntityB` → `EntityA }o|--|| EntityB`
9. **Color styles**: remove all `style ... fill:`, `classDef ... fill:`, `stroke:#...`

#### Step 4: Re-check
- Repeat steps 1-3 until no errors found
- Maximum 5 iterations (if after 5 — stop with warning)

#### Step 5: Final Validation
- All mermaid blocks pass syntax check (14 items from Step 2)
- No unclosed fences
- No edge-labels with parentheses without quotes
- All node IDs — ASCII
- No empty lines inside blocks
- No <br/> tags
- No style/classDef with colors
- graph/flowchart have direction

**Without passing Self-Check — artifacts are considered invalid!**

---

### T4b: Parse Validation (RECOMMENDED)

**After T4, run the automated parse validator.** This step uses Mermaid's actual parser to catch errors the checklist might miss.

The validator (`scripts/validate-mermaid.sh`) works in two modes:

1. **If `pi-rsg` is found** anywhere up the directory tree — delegates to `pi-rsg`'s `validate-mermaid` wrapper (which includes the DOMPurify patch required for Mermaid v10+).
2. **If `pi-rsg` is not found** — falls back to a standalone Node.js script.

#### Step 1: Run the validator

```bash
# Validate all generated artifacts
./scripts/validate-mermaid.sh

# Validate a specific directory
./scripts/validate-mermaid.sh artifacts/SDD/

# Validate a specific file
./scripts/validate-mermaid.sh artifacts/SDD/SDD-001-transport-layer/SDD-001-transport-layer.md
```

#### Step 2: Fix parse errors

The validator outputs specific parse errors to stderr (file path + error message). Fix each error and re-run until exit code is 0.

```bash
./scripts/validate-mermaid.sh artifacts/ && echo "✓ All diagrams valid"
```

#### Step 3: Iterative fix loop

```bash
for i in 1 2 3 4 5; do
  if ./scripts/validate-mermaid.sh artifacts/; then
    echo "✓ All diagrams passed on attempt $i"
    break
  fi
  echo "Attempt $i failed, fixing errors..."
  # agent fixes errors based on stderr output
done
```

**Maximum 5 iterations.** If errors persist after 5 — stop with a warning and note unresolved issues in the SDD/CDD.

**Why this matters:** The T4 checklist covers structural patterns, but `mermaid.parse()` catches every syntax error the real parser enforces — including edge cases the checklist doesn't enumerate.

---

## Input artifacts (from pi-rsg)

- `final/*.md` — chapter drafts
  - `01-modules-overview.md` — modules table (exhaustive)
  - `02-entities.md` — entities table (models/structs/types)
  - `03-actions.md` — actions table (controllers/handlers/endpoints)
  - `04-data.md` — data table (DB schema/migrations)
  - `05-dependencies.md` — dependencies table (gems/pip/npm)
  - `06-diagrams.md` — Mermaid diagrams (ER, module dep, sequences)
  - `07-flows.md` — per-use-case sequences (optional)
  - `08-cross-cutting.md` — cross-cutting concerns (auth/logging/transactions)
- `inventory.json` — inventory units
- `wbs.json` — work breakdown structure
- `questions.json` — unresolved questions

## Output artifacts

```
artifacts/
├── SDD/
│   └── SDD-001-<scope-name>/
│       ├── SDD-001-<scope-name>.md
│       ├── CDD-001-1-<component-a>.md
│       └── CDD-001-2-<component-b>.md
└── CDD/
    └── CDD-002-<standalone>.md  (if no SDD)
```

- `SDD-{NNN}-{scope-name}.md` — System Design Doc (sequential numbering)
- `CDD-{NNN}-{K}-{component}.md` — Component Design Docs (local numbering under SDD)
- `CDD-{NNN}-{component}.md` — Component Design Docs (sequential numbering, if no SDD)

---

## Edge Cases and Handling

| Situation | Handling |
|-----------|----------|
| `final/` empty or missing | Error: "pi-rsg not completed. Run pi-rsg first." |
| No `01-modules-overview.md` | Error: "Cannot determine components. Requires modules overview." |
| Component has only 🔴 ASSUMED data | Warning: "Component fully inferred, requires SME confirmation" |
| No `questions.json` | Continue without open questions, mark in SDD/CDD |
| No `07-flows.md` (event flows) | Skip Event contracts, mark [ASK SME] in SDD |
| Single component vs multiple components | If 1 module → one CDD. If >1 → multiple CDDs + SDD |
| `depth_mode: comprehensive` | Use full descriptions from chapters (≥200 lines/chapter) |
| `depth_mode: outline` | Use tables from Layer 1/2 chapters |

---

## Mermaid Diagram Rules (STRICT)

**All mermaid diagrams must follow these rules. Violation = parsing error.**

### 0. Mermaid format requirement (mandatory)

All diagrams in generated SDD/CDD MUST be rendered as **Mermaid fenced code blocks** (` ```mermaid … ``` `). **ASCII-art diagrams, box-drawing text diagrams, and any other hand-crafted diagram formats are FORBIDDEN.**

**Why**: ASCII diagrams do not render as interactive SVG/HTML in the spec viewer, cannot be parsed for quality gates, and break the consistent visual language across chapters. Mermaid is the only supported diagram format.

**Forbidden**:
- ❌ ASCII box-drawing diagrams (e.g. `┌──────┐  ┌──────┐`)
- ❌ Text-based flowcharts using `+---+`, `-->`, `|` characters
- ❌ Any diagram not wrapped in a ```mermaid fence

**Required**:
- ✅ Every diagram → fenced code block with ` ```mermaid ` opening and ` ``` ` closing
- ✅ Use the appropriate diagram type: `graph` / `flowchart` for architecture, `sequenceDiagram` for flows, `erDiagram` for data models, `stateDiagram-v2` for state machines
- ✅ See the Mermaid styling contract below for color/styling rules

### 1. NODE IDS — always ASCII, label in quotes:
```mermaid
✅ MS["Microservice"]
❌ Microservice[MS]  (Unicode as ID)
❌ MS[Microservice]  (Cyrillic outside quotes)
```

### 2. EDGE LABELS — if parentheses, quotes or special characters:
```mermaid
✅ |"remove_task (periodic)"|
✅ |"register_method()"|
❌ |remove_task (periodic)|  ← parses () as shape specifier
```

### 3. LINE BREAKS — only \n, NEVER <br/>:
```mermaid
✅ ["Task\nManager"]
❌ ["Task<br/>Manager"]  ← HTML tags not parsed in flowchart
```

### 4. EMPTY LINES — inside ```mermaid ... ``` block there are NONE:
```mermaid
✅ all lines consecutive without empty lines between them
❌ TQH -.-> Redis[(Redis)]

    STM -->|label| Node  ← empty line breaks it
```

### 5. SPECIAL CHARACTERS in labels — MUST be in quotes:
```mermaid
✅ ["dict[str, Callable]"]
❌ [dict[str, Callable]]  ← [] and {} break parser
```

### 6. SHAPE SPECIFIERS with Cyrillic — DO NOT USE:
```mermaid
❌ ((Cyrillic))  ← double-circle shape does not parse Unicode
✅ MS["Microservice"]  ← ASCII ID + quotes
```

### 7. SUBGRAPH LABELS — Cyrillic in quotes:
```mermaid
✅ subgraph MS["Microservice"]
❌ subgraph MS[Microservice]
```

### 8. DOTTED ARROWS — without empty lines:
```mermaid
✅ TQH -.-> Redis[(Redis)]\n    STM -->|label| Node
❌ TQH -.-> Redis[(Redis)]

    STM -->|label| Node  ← empty line breaks it
```

---

## Mermaid Self-Validation (mandatory before saving)

**Before saving any chapter to `transformed/`, the agent MUST verify every Mermaid diagram it wrote is structurally valid.** Run these checks before calling the chapter complete:

1. **Every ` ```mermaid ` has a closing ` ``` `** — no unclosed fences
2. **No `state X --> Y:` anti-pattern** — in Mermaid state diagrams, transitions are written as `Expired --> Queued: label`, NOT `state Expired --> Queued:`. The word `state` is only used for declaring initial/final states (`state [initial]`, `state [*]`).
3. **No `node X --> Y:` anti-pattern** — node declarations use parentheses or brackets, not `-->`
4. **`graph` / `flowchart` has a direction** — must be `graph TB`, `flowchart LR`, etc. Bare `graph` or `flowchart` without direction is invalid
5. **ER diagram relationships have cardinality** — use `}o|--||`, `||--|{`, etc. Bare `EntityA --> EntityB` without cardinality markers is invalid
6. **No trailing colons on transition labels** — `Expired --> Queued: label` is valid; `Expired --> Queued:` (colon with no text after) may be valid but look suspicious
7. **No `style ... fill:` or `classDef ... fill:`** — see Mermaid styling contract below
8. **No hex/rgb/named-color literals anywhere** — see Mermaid styling contract below
9. **Edge labels with parentheses are quoted** — `|"label (text)"|` not `|label (text)|`
10. **All node IDs are ASCII** — no Unicode characters in ID positions

**If any check fails, fix the diagram before saving.** A malformed Mermaid block will not render in the spec viewer and is a critical error.

---

## Mermaid Styling Contract (mandatory)

Every Mermaid diagram emitted into generated SDD/CDD MUST be **structure-only — no color, no node-level fill, no per-node styling**. The rendering host supplies a theme-aware palette via CSS variables (`--mermaid-node-bg`, `--mermaid-line`, etc.) and switches it on light / dark / auto theme changes. Hardcoded colors in the diagram source **override the host palette**, break dark mode, and look "decorated by whim" because the agent has no spec-defined convention to follow.

**Forbidden** in Mermaid source:

- ❌ `style A fill:#e1f5ff` / `style B fill:#fff9c4` / any per-node `style ... fill:`
- ❌ `classDef foo fill:#...` / `class A foo` color-bearing class definitions
- ❌ `stroke:#...` / `color:#...` / any hex / rgb / named-color literal anywhere in the diagram body
- ❌ `linkStyle 0 stroke:#...,stroke-width:3px` (color part forbidden; width-only is fine)

**Allowed** (these convey structure, not decoration):

- ✅ Edge arrow types (`-->`, `-.->`, `==>`, `--x`, `--o`)
- ✅ Edge labels (`A -->|owns| B`)
- ✅ Node shapes (`A[...]`, `A(...)`, `A{...}`, `A>...]`, `A((...))`) — shape carries meaning (rectangle / round / diamond / etc.)
- ✅ Subgraphs (`subgraph Group ... end`) for grouping
- ✅ Diagram types (`graph TB`, `flowchart LR`, `sequenceDiagram`, `erDiagram`, `stateDiagram-v2`, `classDiagram`)
- ✅ Direction modifiers (`TB`, `LR`, etc.) on the top line

**Why this contract exists**: in a previous run the agent emitted `style A fill:#e1f5ff` etc. in one chapter (and only one chapter, inconsistently), picking pale Material-Design colors based on its own interpretation of node semantics. There is **no convention recorded in this skill** that maps semantics to colors, so any color the agent picks is fabricated. Removing color from the source lets the host's themed palette do its job consistently across all diagrams.

If a particular node needs visual emphasis, use **shape** (e.g. diamond for decision, double-circle for terminal state) — not color.

## Key Principles

- **Independence**: skill reads `.pi-rsg/` read-only, does not write there; writes to `artifacts/` in the current working directory
- **No scripts**: do not write Python, Node.js, or any other standalone scripts for artifact parsing. All parsing uses bash one-liners (`grep`, `find`, `cat`, `jq` if available). Only SDD and CDD markdown files are valid output artifacts.
  - **Exception:** `scripts/validate-mermaid.{js,sh}` is the sole allowed script — it validates Mermaid diagrams. It first tries to use `pi-rsg`'s `validate-mermaid` (if found in the tree), otherwise falls back to a standalone validator. Do NOT write additional scripts.
- **Confidence labels**: preserve 🟢 VERIFIED / 🟡 INFERRED / 🔴 ASSUMED from pi-rsg
- **Language**: output follows `goal.json.output_language` (default: Russian)
  - Templates selected from `templates/ru/` or `templates/en/` based on language
  - If `output_language` not set in goal.json → defaults to Russian
- **Mermaid contract**: structure-only, no hardcoded colors (like pi-rsg)
- **Cross-reference**: SDD ↔ CDD linked with mutual references
- **Artifact structure**: SDD/CDD stored per team rules (sequential numbering, SDD→CDD hierarchy)
- **Mermaid validation**: all diagrams pass Self-Check before finalization
- **Mermaid format**: only fenced code blocks, no ASCII-art diagrams
- **Mermaid styling**: structure-only — shape for emphasis, not color
