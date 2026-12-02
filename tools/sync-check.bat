@echo off
rem Read-only sync check between this copy and GitHub (origin). Changes nothing.
rem Run at the start and at the end of every session, on every machine.
cd /d "%~dp0\.."

git fetch -q origin
if errorlevel 1 (
  echo [STOP] Cannot reach GitHub, so sync state is unknown. Do not assume. Ask the user.
  goto end
)

for /f %%a in ('git rev-parse --abbrev-ref HEAD') do set BRANCH=%%a
for /f %%a in ('git rev-parse --short HEAD') do set LOCAL=%%a
for /f %%a in ('git rev-parse --short origin/main') do set REMOTE=%%a
for /f %%a in ('git rev-list --count HEAD..origin/main') do set BEHIND=%%a
for /f %%a in ('git rev-list --count origin/main..HEAD') do set AHEAD=%%a
set DIRTY=0
for /f %%a in ('git status --porcelain ^| find /c /v ""') do set DIRTY=%%a

echo Branch:        %BRANCH%
echo Local commit:  %LOCAL%
echo GitHub main:   %REMOTE%
echo Behind GitHub: %BEHIND% commit(s)
echo Ahead of it:   %AHEAD% commit(s)
echo Uncommitted:   %DIRTY% file(s)
echo.

if not "%BEHIND%"=="0" if not "%AHEAD%"=="0" (
  echo [STOP] Diverged: both sides have new commits. Do not pull or push. Ask the user.
  goto end
)
set OK=1
if not "%BEHIND%"=="0" (echo [ACTION] Behind GitHub: run "git pull --ff-only" before working. & set OK=0)
if not "%AHEAD%"=="0" (echo [ACTION] Ahead of GitHub: push before the other side starts. & set OK=0)
if not "%DIRTY%"=="0" (echo [ACTION] Uncommitted changes exist: commit them or tell the user. & set OK=0)
if "%OK%"=="1" echo [OK] In sync with GitHub main (comparison is with origin/main; branch is %BRANCH%).

:end
pause
