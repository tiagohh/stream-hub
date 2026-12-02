@echo off
rem Research scraper one-click. Untested on Windows (no Windows machine in the cloud environment).
cd /d "%~dp0"
where py >nul 2>nul
if errorlevel 1 (
  echo [X] Python launcher "py" not found. Install Python 3 from https://www.python.org/downloads/ and run this again.
  pause
  exit /b 1
)
if not exist .venv (py -m venv .venv)
call .venv\Scripts\pip install -q -r requirements.txt
if errorlevel 1 (echo [X] pip install failed & pause & exit /b 1)
.venv\Scripts\python scrape.py %*
echo.
echo Reports are in the out folder. Send them to the AI.
pause
