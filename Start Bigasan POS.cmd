@echo off
title Bigasan POS
cd /d "%~dp0"

rem Already running: only open the page.
curl.exe -s --max-time 5 http://localhost:4173 | find "Bigasan POS" >nul && (
  start "" http://localhost:4173
  exit /b 0
)

where npm.cmd >nul 2>nul || (
  echo Node.js is missing. Install version 24 from https://nodejs.org, then try again.
  pause
  exit /b 1
)

if not exist node_modules (
  echo First start: installing. This can take a few minutes.
  call npm.cmd ci || (pause & exit /b 1)
)
if not exist dist\index.html (
  echo First start: building the app.
  call npm.cmd run build || (pause & exit /b 1)
)

echo Keep this window open while you use Bigasan POS. Close it to stop the app.
call npm.cmd run preview -- --port 4173 --strictPort --open || pause
