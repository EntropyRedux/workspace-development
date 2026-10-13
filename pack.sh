#!/usr/bin/env bash
# ==============================================================================
# LocalActive v3.0 - Bundle Packager (POSIX)
# File Path: pack.sh
# ==============================================================================

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
node "${SCRIPT_DIR}/pack.mjs" "$@"
