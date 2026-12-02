@echo off
rem Runs the project checks in CI order: lint, format:check, typecheck, test, build.
rem Usage: run-tests.bat [quick] [all] [/nopause]
rem   quick    = tests only
rem   all      = keep going after a failure (default: stop at the first failure)
rem   /nopause = do not wait for a key at the end
rem Output goes to test-results.txt. Exit code: 0 = pass, 1 = a step failed, 2 = setup problem.
rem Developer tool. Windows behaviour of this file is unverified until a Windows run.
cd /d "%~dp0"
title StreamHub tests
set "OUT=%~dp0test-results.txt"
set "STEPFILE=%~dp0test-step.txt"
set "QUICK=0"
set "ALL=0"
set "NOPAUSE=0"
set "FAILS=0"
set "RAN=0"
for %%a in (%*) do (
  if /i "%%a"=="quick" set "QUICK=1"
  if /i "%%a"=="all" set "ALL=1"
  if /i "%%a"=="/nopause" set "NOPAUSE=1"
)

echo === StreamHub tests %DATE% %TIME% === > "%OUT%"
echo.
echo === StreamHub tests (output: test-results.txt) ===

if not exist "package.json" (
  echo [FAIL] package.json not found. Run this from the StreamHub folder.
  set "RC=2"
  goto finish
)
where node >nul 2>&1
if errorlevel 1 (
  echo [FAIL] Node.js is not installed. Double-click install.bat first.
  set "RC=2"
  goto finish
)
node -e "const [a,b]=process.versions.node.split('.').map(Number);process.exit(a>22||(a===22&&b>=13)?0:1)"
if errorlevel 1 (
  echo [FAIL] Node.js 22.13 or newer is needed. Double-click install.bat.
  set "RC=2"
  goto finish
)
if not exist "node_modules" (
  echo [FAIL] node_modules is missing. Double-click install.bat first.
  set "RC=2"
  goto finish
)

if "%QUICK%"=="1" (
  call :step "test" "npm test"
) else (
  call :step "lint" "npm run lint"
  call :step "format:check" "npm run format:check"
  call :step "typecheck" "npm run typecheck"
  call :step "test" "npm test"
  call :step "build" "npm run build"
)

set "RC=0"
if not "%FAILS%"=="0" set "RC=1"

:finish
del "%STEPFILE%" >nul 2>&1
echo.
if "%RC%"=="0" (
  echo ==================== PASS ====================
) else if "%RC%"=="2" (
  echo ============ SETUP PROBLEM, see above ============
) else (
  echo ==================== FAIL ====================
  echo Full output: test-results.txt
)
if "%NOPAUSE%"=="0" pause
exit /b %RC%

:step
if not "%FAILS%"=="0" if not "%ALL%"=="1" (
  echo [SKIP] %~1
  exit /b 0
)
call :now
set "T0=%SEC%"
call %~2 > "%STEPFILE%" 2>&1
set "SRC=%errorlevel%"
call :now
set /a "DT=SEC-T0"
if %DT% LSS 0 set /a "DT+=86400"
echo --- %~1 (%~2) --- >> "%OUT%"
type "%STEPFILE%" >> "%OUT%"
if "%SRC%"=="0" (
  echo [OK]   %~1  - %DT% s
) else (
  set /a "FAILS+=1"
  echo [FAIL] %~1  - %DT% s, exit code %SRC%, last 30 lines:
  powershell -NoProfile -Command "Get-Content -Tail 30 -LiteralPath '%STEPFILE%'"
)
exit /b 0

:now
set "TT=%TIME: =0%"
for /f "tokens=1-3 delims=:.," %%a in ("%TT%") do set /a "SEC=(1%%a-100)*3600+(1%%b-100)*60+(1%%c-100)"
exit /b 0
