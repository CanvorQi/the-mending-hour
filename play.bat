@echo off
title The Mending Hour
cd /d "%~dp0"
where npx >nul 2>nul
if errorlevel 1 (
  echo Node.js is required: https://nodejs.org
  pause
  exit /b 1
)
echo The Mending Hour: http://localhost:3004
echo Close this window to stop the server.
start "" /min powershell -NoProfile -Command "for($i=0;$i -lt 60;$i++){try{$null=Invoke-WebRequest -UseBasicParsing http://localhost:3004;Start-Process http://localhost:3004;break}catch{Start-Sleep 1}}"
call npx --yes serve -l 3004 .
pause