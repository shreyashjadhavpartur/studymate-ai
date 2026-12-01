@echo off
title StudyMate AI
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo Node.js is not installed.
  echo Download the LTS version from https://nodejs.org, install it, then double-click start.bat again.
  echo.
  pause
  exit /b 1
)

if not exist "server\.env" (
  if exist "server\rename-me-to-.env.txt" (
    ren "server\rename-me-to-.env.txt" .env
    echo Created server\.env
  )
)

if not exist "node_modules" (
  echo Installing root packages...
  call npm install
)
if not exist "server\node_modules" (
  echo Installing server packages...
  call npm install --prefix server
)
if not exist "client\node_modules" (
  echo Installing client packages...
  call npm install --prefix client
)

echo.
echo Starting StudyMate AI. The browser will open at http://localhost:5173
echo Keep this window open while you use the app. Press Ctrl+C to stop.
echo.
start "" cmd /c "timeout /t 10 >nul & start http://localhost:5173"
call npm run dev
pause
