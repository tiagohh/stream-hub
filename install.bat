@echo off
setlocal EnableDelayedExpansion
rem StreamHub one-click setup for Windows 11 (Windows 10 unsupported, untested). Double-click this file.
rem It installs Node.js and Git if missing, installs the project, and starts the app.
cd /d "%~dp0"
title StreamHub setup

echo.
echo === StreamHub setup ===
echo Folder: %CD%
echo.

rem ---------- Node.js (needs version 22.13 or newer) ----------
call :check_node
if "!NODE_OK!"=="1" goto node_ready

where winget >nul 2>&1
if errorlevel 1 (
  echo [X] Node.js 22.13+ is missing and winget is not available.
  echo     Install the LTS version from https://nodejs.org then run this file again.
  goto fail
)
echo [..] Installing Node.js LTS with winget. Windows may show an administrator (UAC) prompt: accept it.
winget install --id OpenJS.NodeJS.LTS -e --silent --accept-package-agreements --accept-source-agreements
set "PATH=%ProgramFiles%\nodejs;%PATH%"
call :check_node
if not "!NODE_OK!"=="1" (
  echo [X] Node.js was installed but is not visible yet.
  echo     Close this window, then double-click install.bat again.
  goto fail
)

:node_ready
for /f "delims=" %%v in ('node -v') do echo [OK] Node.js %%v

rem ---------- Git (optional, needed to pull updates) ----------
where git >nul 2>&1
if errorlevel 1 (
  where winget >nul 2>&1
  if not errorlevel 1 (
    echo [..] Installing Git with winget.
    winget install --id Git.Git -e --silent --accept-package-agreements --accept-source-agreements
    set "PATH=%ProgramFiles%\Git\cmd;%PATH%"
  ) else (
    echo [!] Git not found. Optional, but you need it to pull updates.
  )
)
where git >nul 2>&1 && echo [OK] Git found

rem ---------- Project dependencies ----------
echo.
echo [..] Installing project packages (a few minutes the first time)...
if exist package-lock.json (call npm ci) else (call npm install)
if errorlevel 1 goto fail

rem ---------- Electron binary (install script may not run; unverified why) ----------
if not exist "node_modules\electron\dist\electron.exe" (
  echo [..] Downloading the Electron runtime...
  node node_modules\electron\install.js
  if errorlevel 1 goto fail
)
echo [OK] Electron ready

rem ---------- Settings file ----------
if not exist ".env" (
  if exist ".env.example" copy /y ".env.example" ".env" >nul
  echo [OK] Created .env from .env.example. Fill it in later; never share it.
)

rem ---------- Health check ----------
echo.
echo [..] Running the project checks (lint, types, tests)...
call npm run check
if errorlevel 1 (
  echo [!] Some checks failed. The app may still run. Tell the AI: "npm run check fails, fix it".
) else (
  echo [OK] All checks passed
)

rem ---------- Preflight (same checks start.bat runs; output also saved to start-log.txt) ----------
echo.
echo [..] Final preflight...
node tools\preflight.mjs > start-preflight.txt 2>&1
set "PF=!errorlevel!"
type start-preflight.txt
echo === install.bat preflight === > start-log.txt
type start-preflight.txt >> start-log.txt
del start-preflight.txt >nul 2>&1
if not "!PF!"=="0" (
  echo [X] The preflight found a problem. Read the Why/Fix lines above. A copy is in start-log.txt.
  goto fail
)

echo.
echo === Setup finished ===
echo To start the app later: double-click start.bat, or run "npm run dev".
echo.
choice /m "Start StreamHub now"
if errorlevel 2 goto end
call npm run dev
goto end

:check_node
set "NODE_OK=0"
where node >nul 2>&1
if errorlevel 1 exit /b 0
for /f "tokens=1,2 delims=." %%a in ('node -v') do (set "NMAJ=%%a" & set "NMIN=%%b")
set "NMAJ=!NMAJ:v=!"
if !NMAJ! GTR 22 set "NODE_OK=1"
if !NMAJ! EQU 22 if !NMIN! GEQ 13 set "NODE_OK=1"
exit /b 0

:fail
echo.
echo Setup stopped. Copy the red/error text above and send it to the AI or your developer.
pause
exit /b 1

:end
pause
endlocal
