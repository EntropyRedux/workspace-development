#!/usr/bin/env bash
# ==============================================================================
# LocalActive v3.0 - 1-Click Universal Workspace Installer (macOS, Linux, WSL)
# File Path: install.sh
# 
# Usage:
#   ./install.sh                      (interactive prompt, default: ~/Projects/LocalActive)
#   ./install.sh /path/to/workspace   (installs directly to specified folder)
# ==============================================================================

set -eo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ZIP_FILE="${SCRIPT_DIR}/localactive-v3.0.zip"

echo "======================================================================"
echo "LocalActive v3.0 - Universal Workspace Installer (POSIX)"
echo "======================================================================"
echo ""

if [ ! -f "${ZIP_FILE}" ]; then
  echo "❌ [ERROR] Distribution bundle '${ZIP_FILE}' was not found." >&2
  echo "Please ensure 'localactive-v3.0.zip' exists alongside this script." >&2
  exit 1
fi

TARGET_DIR="${1:-}"

if [ -z "${TARGET_DIR}" ]; then
  DEFAULT_DIR="${HOME}/Projects/LocalActive"
  read -r -p "Enter destination workspace path [default: ${DEFAULT_DIR}]: " USER_INPUT
  TARGET_DIR="${USER_INPUT:-${DEFAULT_DIR}}"
fi

# Expand tilde if present
TARGET_DIR="${TARGET_DIR/#\~/$HOME}"

echo ""
echo "Installing LocalActive v3.0 to:"
echo "  ${TARGET_DIR}"
echo ""

mkdir -p "${TARGET_DIR}"

echo ">>> Unpacking localactive-v3.0.zip..."

if command -v unzip >/dev/null 2>&1; then
  unzip -q -o "${ZIP_FILE}" -d "${TARGET_DIR}"
elif command -v python3 >/dev/null 2>&1; then
  python3 -c "import zipfile; zipfile.ZipFile('${ZIP_FILE}').extractall('${TARGET_DIR}')"
else
  echo "❌ Error: Neither 'unzip' nor 'python3' was found to extract the zip file." >&2
  exit 1
fi

echo "  + Extracted governance protocols (AGENTS.md, .localactive/roles.yaml)"
echo "  + Extracted 18 workflow lifecycle prompts (workflow/)"
echo "  + Extracted verification and audit scripts (scripts/)"
echo "  + Extracted canonical contracts & templates (contracts/, templates/)"

echo ""
echo ">>> Setting executable permissions (chmod +x)..."
find "${TARGET_DIR}/scripts" -type f \( -name "*.sh" -o -name "*.mjs" \) -exec chmod +x {} + 2>/dev/null || true

echo ""
echo "======================================================================"
echo "🎉 [SUCCESS] LocalActive v3.0 installed successfully!"
echo "Target: ${TARGET_DIR}"
echo "======================================================================"
echo ""
echo "Next steps:"
echo "1. Open your AI agent in: ${TARGET_DIR}"
echo "2. Prompt: 'continue with [project]' or 'feature audit [name]'"
echo "======================================================================"
echo ""
