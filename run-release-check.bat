@echo off
rem Runs the release gates G1-G10 without requiring a clean git tree (local run). G6 (packaged smoke) is SKIPPED off CI.
rem Usage: run-release-check.bat [/nopause]. Output: release-check-results.txt. Exit: 0 = pass, 1 = a gate failed, 2 = setup problem.
rem Developer tool. Windows behaviour of this file is unverified until a Windows run.
cd /d "%~dp0"
title StreamHub release check
set "NOPAUSE=0"
for %%a in (%*) do if /i "%%a"=="/nopause" set "NOPAUSE=1"
set "RC=2"

if not exist "package.json" (
  echo [FAIL] package.json not found. Run this from the StreamHub folder.
  goto finish
)
where node >nul 2>&1
if errorlevel 1 (
  echo [FAIL] Node.js is not installed. Double-click install.bat first.
  goto finish
)
node -e "const [a,b]=process.versions.node.split('.').map(Number);process.exit(a>22||(a===22&&b>=13)?0:1)"
if errorlevel 1 (
  echo [FAIL] Node.js 22.13 or newer is needed. Double-click install.bat.
  goto finish
)
if not exist "node_modules" (
  echo [FAIL] node_modules is missing. Double-click install.bat first.
  goto finish
)

echo === StreamHub release check (output: release-check-results.txt) ===
call npm run release:check -- --allow-dirty > release-check-results.txt 2>&1
set "RC=%errorlevel%"
if not "%RC%"=="0" set "RC=1"
powershell -NoProfile -Command "Get-Content -Tail 30 -LiteralPath 'release-check-results.txt'"
echo.
if "%RC%"=="0" (echo ==================== PASS ====================) else (echo ==================== FAIL ====================)

:finish
if "%NOPAUSE%"=="0" pause
exit /b %RC%
