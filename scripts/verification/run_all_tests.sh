#!/usr/bin/env bash
# ==============================================================================
# LocalActive v3.0 - Unified One-Click Verification Runner (POSIX)
# File Path: scripts/verification/run_all_tests.sh
# ==============================================================================

set -eo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

if command -v node >/dev/null 2>&1; then
  exec node "${SCRIPT_DIR}/run_all_tests.mjs" "$@"
fi

echo "[ERROR] Node.js is required to execute LocalActive verification harness." >&2
exit 1
