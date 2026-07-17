# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added
- SDD (System Design Doc) template — Russian and English versions
- CDD (Component Design Doc) template — Russian and English versions
- Mapping table: pi-rsg artifacts → SDD/CDD sections (Russian and English)
- Template language selection based on `goal.json.output_language` (`ru` default, `en` for English)
- Confidence label preservation (VERIFIED / INFERRED / ASSUMED) from pi-rsg artifacts
- Cross-reference linking between SDD and CDD documents (bidirectional)
- Mermaid diagram validation — T4 self-check phase with 14-point checklist (no `state X --> Y:` anti-pattern, no bare `graph` without direction, ER cardinality required)
- Traceability matrix linking SDD/CDD sections to source pi-rsg files
