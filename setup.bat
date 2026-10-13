@echo off
rem ==============================================================================
rem LocalActive v3.0 - One-Click Setup (Windows)
rem File Path: setup.bat
rem 
rem Usage:
rem   setup.bat                  (installs LocalActive in current directory)
rem   setup.bat C:\Path\To\Work  (installs LocalActive to target directory)
rem ==============================================================================

setlocal enabledelayedexpansion

set "SCRIPT_DIR=%~dp0"
set "TARGET_DIR=%~1"
if "%TARGET_DIR%"=="" set "TARGET_DIR=%CD%"

where node >nul 2>&1
if %ERRORLEVEL% NEQ 0 (
  echo [ERROR] Node.js is required to install LocalActive.
  echo Please download and install Node.js from https://nodejs.org/
  exit /b 1
)

echo ======================================================================
echo LocalActive v3.0 - Automated Windows Setup
echo Target: %TARGET_DIR%
echo ======================================================================
echo.

node "%SCRIPT_DIR%init_localactive.mjs" --target "%TARGET_DIR%" %*

if %ERRORLEVEL% EQU 0 (
  echo.
  echo [SUCCESS] LocalActive v3.0 installed successfully.
  exit /b 0
) else (
  echo.
  echo [FAILED] Setup encountered an error.
  exit /b %ERRORLEVEL%
)
