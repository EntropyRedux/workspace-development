@echo off
rem ==============================================================================
rem LocalActive v3.0 - 1-Click Universal Workspace Installer (Windows)
rem File Path: install.bat
rem 
rem Usage:
rem   install.bat                        (interactive prompt, default: C:\Projects\LocalActive)
rem   install.bat C:\Custom\Workspace    (installs directly to specified folder)
rem ==============================================================================

setlocal enabledelayedexpansion

set "SCRIPT_DIR=%~dp0"
set "ZIP_FILE=%SCRIPT_DIR%localactive-v3.0.zip"

echo ======================================================================
echo LocalActive v3.0 - Universal Workspace Installer (Windows)
echo ======================================================================
echo.

if not exist "%ZIP_FILE%" (
  echo [ERROR] Distribution bundle '%ZIP_FILE%' was not found.
  echo Please make sure 'localactive-v3.0.zip' is in the same folder as this script.
  echo.
  pause
  exit /b 1
)

set "TARGET_DIR=%~1"

if "%TARGET_DIR%"=="" (
  set /p "TARGET_DIR=Enter destination workspace path [default: C:\Projects\LocalActive]: "
)

if "%TARGET_DIR%"=="" (
  set "TARGET_DIR=C:\Projects\LocalActive"
)

echo.
echo Installing LocalActive v3.0 to:
echo   %TARGET_DIR%
echo.

if not exist "%TARGET_DIR%" (
  mkdir "%TARGET_DIR%" 2>nul
)

echo [*] Unpacking localactive-v3.0.zip...
powershell -NoProfile -ExecutionPolicy Bypass -Command "Expand-Archive -Path '%ZIP_FILE%' -DestinationPath '%TARGET_DIR%' -Force"

if %ERRORLEVEL% NEQ 0 (
  echo.
  echo [ERROR] Failed to extract archive. Please verify you have write permissions to '%TARGET_DIR%'.
  exit /b %ERRORLEVEL%
)

echo   + Extracted governance protocols (AGENTS.md, .localactive/roles.yaml)
echo   + Extracted 18 workflow lifecycle prompts (workflow/)
echo   + Extracted verification and audit scripts (scripts/)
echo   + Extracted canonical contracts and templates (contracts/, templates/)

echo.
echo ======================================================================
echo [SUCCESS] LocalActive v3.0 installed successfully!
echo Target: %TARGET_DIR%
echo ======================================================================
echo.
echo Next steps:
echo 1. Open your AI agent (Claude Code, Cline, Antigravity, Cursor) in:
echo    %TARGET_DIR%
echo 2. Say: "continue with [project]" or "feature audit [name]"
echo 3. The agent will read AGENTS.md and start operating under v3.0 rules.
echo ======================================================================
echo.
exit /b 0
