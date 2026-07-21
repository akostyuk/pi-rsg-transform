# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added
- **No scripts principle**: explicit prohibition on writing Python, Node.js, or any standalone scripts for artifact parsing — only bash one-liners (`grep`, `find`, `cat`, `jq`) and SDD/CDD markdown files are valid outputs
  - **Exception:** `scripts/validate-mermaid.{js,sh}` — the sole allowed script for Mermaid validation
- **pi-mermaid setup instruction**: explicit recommendation to install `pi-mermaid` extension (`pi install npm:pi-mermaid`) for full TUI rendering and parse-error notifications
- **T4b: Parse Validation** — automated Mermaid diagram validation using `mermaid.parse()`
  - `scripts/validate-mermaid.sh` — smart wrapper: tries `pi-rsg`'s `validate-mermaid` (if found in tree, includes DOMPurify patch), falls back to standalone `validate-mermaid.js`
  - `scripts/validate-mermaid.js` — standalone Node.js validator (fallback, uses globally installed `mermaid` package)
  - Iterative fix loop: up to 5 iterations, agent fixes errors from stderr
- **Unit tests**: `tests/validate-mermaid.test.js` — vitest tests for block extraction and validation logic
- SDD (System Design Doc) template — Russian and English versions
- CDD (Component Design Doc) template — Russian and English versions
- Mapping table: pi-rsg artifacts → SDD/CDD sections (Russian and English)
- Template language selection based on `goal.json.output_language` (`ru` default, `en` for English)
- Confidence label preservation (VERIFIED / INFERRED / ASSUMED) from pi-rsg artifacts
- Cross-reference linking between SDD and CDD documents (bidirectional)
- Mermaid diagram validation — T4 self-check phase with 14-point checklist (no `state X --> Y:` anti-pattern, no bare `graph` without direction, ER cardinality required)
- Traceability matrix linking SDD/CDD sections to source pi-rsg files
