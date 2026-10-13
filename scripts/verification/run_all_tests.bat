@echo off
rem ==============================================================================
rem LocalActive v3.0 - Unified One-Click Verification Runner (Windows Batch)
rem File Path: scripts\verification\run_all_tests.bat
rem ==============================================================================

setlocal enabledelayedexpansion

set "SCRIPT_DIR=%~dp0"

where node >nul 2>&1
if %ERRORLEVEL% EQU 0 (
  node "%SCRIPT_DIR%run_all_tests.mjs" %*
  exit /b %ERRORLEVEL%
)

echo [ERROR] Node.js is required to execute LocalActive verification harness.
exit /b 1
