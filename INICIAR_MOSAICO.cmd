@echo off
setlocal
cd /d "%~dp0"
title Mosaico - diario local
if not exist "runtime\node.exe" (
  echo O componente de execucao nao foi encontrado.
  echo Extraia a pasta completa do ZIP e tente novamente.
  pause
  exit /b 1
)
powershell.exe -NoProfile -Command "try { $r=Invoke-RestMethod -TimeoutSec 2 'http://127.0.0.1:4873/api/health'; if($r.app -eq 'mosaico'){Start-Process 'http://127.0.0.1:4873'; exit 7} } catch {}; exit 0"
if errorlevel 7 exit /b 0
"runtime\node.exe" --no-warnings "app\server.mjs" --open
if errorlevel 1 pause
endlocal
