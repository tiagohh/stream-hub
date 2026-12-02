@echo off
rem Starts StreamHub in development mode (developers only; clients use the installer, see docs\CLIENT.md).
rem Checks everything first and says in plain words what to fix. Everything is logged to start-log.txt.
rem Windows behaviour of this file is unverified until a Windows run; the checks it calls (tools\preflight.mjs) are unit tested.
cd /d "%~dp0"
title StreamHub start
set "LOG=%~dp0start-log.txt"
echo === StreamHub start %DATE% %TIME% === > "%LOG%"

call :say ""
call :say "=== StreamHub start: checking everything first ==="

if not exist "package.json" (
  call :report "Project folder" "package.json was not found here." "Run start.bat from inside the StreamHub folder."
  goto fail
)
call :say "[OK] Project folder"

where node >nul 2>&1
if errorlevel 1 (
  call :report "Node.js" "Node.js is not installed or not on PATH." "Double-click install.bat, then try again."
  goto fail
)
node -e "const [a,b]=process.versions.node.split('.').map(Number);process.exit(a>22||(a===22&&b>=13)?0:1)"
if errorlevel 1 (
  for /f "delims=" %%v in ('node -v') do call :report "Node.js version" "Found %%v but 22.13 or newer is needed." "Double-click install.bat to install the right version."
  goto fail
)
for /f "delims=" %%v in ('node -v') do call :say "[OK] Node.js %%v"

where npm >nul 2>&1
if errorlevel 1 (
  call :report "npm" "npm is not on PATH (it normally comes with Node.js)." "Double-click install.bat, then try again."
  goto fail
)
call :say "[OK] npm found"

rem Packages, electron runtime, workspace links, dev script, folder path, temp write: tools\preflight.mjs
node tools\preflight.mjs > start-preflight.txt 2>&1
set "PF=%errorlevel%"
type start-preflight.txt
type start-preflight.txt >> "%LOG%"
del start-preflight.txt >nul 2>&1
if not "%PF%"=="0" (
  call :say ""
  call :say "[FAIL] Preflight found a problem (see above)."
  goto fail
)

tasklist /fi "imagename eq StreamHub.exe" 2>nul | find /i "StreamHub.exe" >nul
if not errorlevel 1 call :say "[WARN] StreamHub.exe is already running. Close it first, or this window may not open."
tasklist /fi "imagename eq electron.exe" 2>nul | find /i "electron.exe" >nul
if not errorlevel 1 call :say "[WARN] An electron.exe is already running (maybe StreamHub in dev mode)."

call :say ""
call :say "All checks passed. Starting StreamHub..."
call npm run dev
if errorlevel 1 call :say "[FAIL] StreamHub stopped with an error. Send start-log.txt and the text above to your developer."
pause
exit /b 0

:say
echo(%~1
echo(%~1 >> "%LOG%"
exit /b 0

:report
call :say "[FAIL] %~1"
call :say "     Why: %~2"
call :say "     Fix: %~3"
exit /b 0

:fail
echo.
echo Nothing was started. A copy of this text is in start-log.txt (it contains no passwords or .env contents).
pause
exit /b 1
