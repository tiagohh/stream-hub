@echo off
rem Research scraper one-click. Untested on Windows (no Windows machine in the cloud environment).
cd /d "%~dp0"
where py >nul 2>nul
if errorlevel 1 (
  echo [X] Python launcher "py" not found. Install Python 3 from https://www.python.org/downloads/ and run this again.
  pause
  exit /b 1
)
if not exist .venv (
  py -m venv .venv
  if errorlevel 1 (echo [X] Could not create the .venv folder. Check disk space and permissions. & pause & exit /b 1)
)
call .venv\Scripts\pip install -q -r requirements.txt
if errorlevel 1 (echo [X] pip install failed & pause & exit /b 1)
.venv\Scripts\python scrape.py %*
if errorlevel 1 (
  echo [X] The scraper stopped with an error. Send the text above to the AI or your developer.
  pause
  exit /b 1
)
echo.
echo Reports are in the out folder. Send them to the AI.
pause
