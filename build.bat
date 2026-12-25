@echo off
setlocal
title Qwerty - build
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo Node.js is not installed. Get the LTS from https://nodejs.org, then run this again.
  pause
  exit /b 1
)

echo.
echo [1/4] Node version - needs 20 or newer
node -v
echo.

echo [2/4] Installing dependencies - first run downloads Electron, 2-3 minutes
call npm install --no-audit --no-fund
if errorlevel 1 goto fail

echo.
echo [3/4] Building the app
call npm run build
if errorlevel 1 goto fail

echo.
echo [4/4] Packaging for Windows
call npm run dist
if errorlevel 1 goto fail

echo.
echo Done. In the release folder:
echo   Qwerty-Portable-1.0.0.exe   double click, nothing to install
echo   Qwerty-Setup-1.0.0.exe      installer, adds Start menu shortcut
echo.
start "" "release"
pause
exit /b 0

:fail
echo.
echo Build failed. Scroll up for the error.
pause
exit /b 1
