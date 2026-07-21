#!/usr/bin/env bash
#
# validate-mermaid — wrapper for Mermaid validation in pi-rsg-transform.
#
# Tries to use pi-rsg's validate-mermaid wrapper first (preferred — it has
# the DOMPurify patch). Falls back to the standalone script if pi-rsg is
# not found in the tree.
#
# Usage:
#   ./scripts/validate-mermaid.sh                          # validate all artifacts/**/*.md
#   ./scripts/validate-mermaid.sh artifacts/SDD/           # validate specific dir
#   ./scripts/validate-mermaid.sh artifacts/SDD/*.md       # validate specific files
#
# Exit codes:
#   0 — all Mermaid blocks valid (or none found)
#   1 — validation errors
#   2 — usage error

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
PROJECT_DIR="$(cd "$SCRIPT_DIR/../../.." && pwd)"

if [ $# -eq 0 ]; then
  TARGET="${PROJECT_DIR}/artifacts/**/*.md"
else
  TARGET="$@"
fi

# ── Try pi-rsg's validate-mermaid first ──────────────────────────────

PI_RSG_DIR=""
SEARCH_DIR="$PROJECT_DIR"
while [[ "$SEARCH_DIR" != "/" ]]; do
  if [[ -f "$SEARCH_DIR/package.json" ]]; then
    NAME=$(node -e "console.log(JSON.parse(require('fs').readFileSync('$SEARCH_DIR/package.json','utf8')).name)" 2>/dev/null || true)
    if [[ "$NAME" == "pi-rsg" ]]; then
      PI_RSG_DIR="$SEARCH_DIR"
      break
    fi
  fi
  SEARCH_DIR="$(dirname "$SEARCH_DIR")"
done

if [[ -n "$PI_RSG_DIR" && -f "$PI_RSG_DIR/skills/pi-rsg/scripts/validate-mermaid" ]]; then
  # Found pi-rsg — use its wrapper (has DOMPurify patch)
  NODE_MODULES="$PI_RSG_DIR/node_modules"
  if [[ -d "$NODE_MODULES" ]]; then
    exec env "NODE_PATH=$NODE_MODULES" \
      "$PI_RSG_DIR/skills/pi-rsg/scripts/validate-mermaid" \
      --pi-rsg-dir "$PI_RSG_DIR" \
      --dir "$TARGET"
  fi
fi

# ── Fallback: standalone script ──────────────────────────────────────

exec node "${SCRIPT_DIR}/validate-mermaid.js" "$TARGET"
