@echo off
rem StreamHub self-check for clients. Double-click it. It runs the installed StreamHub.exe with --selftest
rem and shows where the report was saved. The report contains no passwords, tokens, file contents or titles.
rem Unverified on a real Windows PC: the install folder below is the NSIS per-user default implied by
rem electron-builder.yml (oneClick false, perMachine false); your install folder may differ.
rem You can also drag StreamHub.exe onto this file, or run: StreamHub-SelfCheck.bat "D:\path\StreamHub.exe"
cd /d "%~dp0"
title StreamHub self-check
set "EXE=%~1"
if "%EXE%"=="" if exist "%LOCALAPPDATA%\Programs\StreamHub\StreamHub.exe" set "EXE=%LOCALAPPDATA%\Programs\StreamHub\StreamHub.exe"
if "%EXE%"=="" if exist "%ProgramFiles%\StreamHub\StreamHub.exe" set "EXE=%ProgramFiles%\StreamHub\StreamHub.exe"

echo.
echo === StreamHub self-check ===
if "%EXE%"=="" (
  echo [FAIL] I could not find StreamHub.exe.
  echo        Fix: drag StreamHub.exe from the folder where you installed StreamHub onto this file.
  echo        Tip: right-click the StreamHub shortcut, "Open file location".
  pause
  exit /b 1
)
if not exist "%EXE%" (
  echo [FAIL] File not found: %EXE%
  pause
  exit /b 1
)
echo Using the installed app. Running the checks, this takes up to a minute...
del /q "%USERPROFILE%\Desktop\StreamHub-selfcheck-*.txt" "%APPDATA%\StreamHub\StreamHub-selfcheck-*.txt" 2>nul
start "" /wait "%EXE%" --selftest
set "RC=%errorlevel%"

set "REPORT="
for /f "delims=" %%f in ('dir /b /o-d "%USERPROFILE%\Desktop\StreamHub-selfcheck-*.txt" 2^>nul') do if not defined REPORT set "REPORT=%USERPROFILE%\Desktop\%%f"
if not defined REPORT for /f "delims=" %%f in ('dir /b /o-d "%APPDATA%\StreamHub\StreamHub-selfcheck-*.txt" 2^>nul') do if not defined REPORT set "REPORT=%APPDATA%\StreamHub\%%f"

if not defined REPORT (
  echo [FAIL] The check did not write a report ^(exit code %RC%^). Tell your developer.
  pause
  exit /b 1
)
echo.
type "%REPORT%"
echo.
echo Report file: %REPORT%
echo Send that file to your developer. It contains no secrets.
if not "%RC%"=="0" echo Result: at least one check FAILED.
pause
exit /b %RC%
