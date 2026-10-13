#!/usr/bin/env bash
# ==============================================================================
# LocalActive v3.0 - One-Click Setup (POSIX: Linux, macOS, WSL)
# File Path: setup.sh
# 
# Usage:
#   ./setup.sh                 (installs LocalActive in current directory)
#   ./setup.sh /path/to/work   (installs LocalActive to target directory)
# ==============================================================================

set -eo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
TARGET_DIR="${1:-$PWD}"

if ! command -v node >/dev/null 2>&1; then
  echo "❌ Error: Node.js is required to install LocalActive." >&2
  echo "Please install Node.js (https://nodejs.org/)." >&2
  exit 1
fi

echo "======================================================================"
echo "LocalActive v3.0 - Automated POSIX Setup"
echo "Target: ${TARGET_DIR}"
echo "======================================================================"
echo ""

node "${SCRIPT_DIR}/init_localactive.mjs" --target "${TARGET_DIR}" "$@"

echo ""
echo "✅ LocalActive v3.0 installed successfully on this device."
