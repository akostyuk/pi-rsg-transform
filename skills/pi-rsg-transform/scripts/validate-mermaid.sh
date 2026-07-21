#!/usr/bin/env bash
# validate-mermaid.sh — Bash wrapper for validate-mermaid.js
#
# Usage:
#   ./scripts/validate-mermaid.sh                          # validate all artifacts/**/*.md
#   ./scripts/validate-mermaid.sh artifacts/SDD/           # validate specific dir
#   ./scripts/validate-mermaid.sh artifacts/SDD/*.md       # validate specific files
#
# Exit codes:
#   0 — all mermaid blocks valid (or no blocks found)
#   1 — one or more blocks failed validation

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
PROJECT_DIR="$(cd "$SCRIPT_DIR/../../.." && pwd)"

if [ $# -eq 0 ]; then
  # Default: validate all .md files under artifacts/
  TARGET="${PROJECT_DIR}/artifacts/**/*.md"
else
  TARGET="$@"
fi

exec node "${SCRIPT_DIR}/validate-mermaid.js" "$TARGET"
