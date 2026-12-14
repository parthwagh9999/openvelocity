@echo off
setlocal
cd /d "%~dp0"

title OPENVELOCITY - Launching...

REM Clear Electron-as-Node override so launched Electron runs as the desktop browser
set "ELECTRON_RUN_AS_NODE="

where node >nul 2>&1
if errorlevel 1 (
  echo [OPENVELOCITY] Node.js was not found in PATH.
  echo Install Node.js 22+ from https://nodejs.org/ and try again.
  pause
  exit /b 1
)

if not exist "node_modules\electron\dist\electron.exe" (
  echo [OPENVELOCITY] First-time setup: installing dependencies...
  call npm install
  if errorlevel 1 (
    echo [OPENVELOCITY] Failed to install dependencies.
    pause
    exit /b 1
  )
)

set "NEEDS_BUILD=0"
if /I "%~1"=="--rebuild" set "NEEDS_BUILD=1"
if not exist "out\main\index.js" set "NEEDS_BUILD=1"
if not exist "out\renderer\index.html" set "NEEDS_BUILD=1"
if not exist "out\preload\shell-preload.js" set "NEEDS_BUILD=1"

if "%NEEDS_BUILD%"=="1" (
  echo [OPENVELOCITY] Building application bundles...
  call npm run build
  if errorlevel 1 (
    echo [OPENVELOCITY] Build failed.
    pause
    exit /b 1
  )
)

start "OPENVELOCITY" "%CD%\node_modules\electron\dist\electron.exe" "%CD%"
if errorlevel 1 (
  echo [OPENVELOCITY] Failed to start Electron.
  pause
  exit /b 1
)

exit /b 0
