@echo off
setlocal
cd /d "%~dp0"
docker info >nul 2>&1
if errorlevel 1 (
  echo Start Docker Desktop with Linux containers, then try again.
  pause
  exit /b 1
)
docker image inspect mospolyphysics:portable-20261027-amd64 >nul 2>&1
if errorlevel 1 (
  echo Loading the bundled site image. Please wait...
  docker load --input "%~dp0mospolyphysics-image.tar.gz"
  if errorlevel 1 goto failed
)
docker compose -f compose.yaml up -d --wait --wait-timeout 120
if errorlevel 1 goto failed
start "" "http://localhost:8000"
echo Site is ready: http://localhost:8000
echo To stop it, run STOP.cmd. Saved data will remain.
pause
exit /b 0
:failed
echo Startup failed. Check Docker Desktop and whether port 8000 is available.
docker compose -f compose.yaml logs --tail 30
pause
exit /b 1
