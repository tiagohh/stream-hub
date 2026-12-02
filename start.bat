@echo off
rem Starts StreamHub in development mode. Run install.bat first.
cd /d "%~dp0"
if not exist node_modules (
  echo Run install.bat first.
  pause
  exit /b 1
)
call npm run dev
pause
