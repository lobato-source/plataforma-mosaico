@echo off
setlocal
cd /d "%~dp0"
title Instalar ou atualizar Mosaico 0.7.0
if not exist "runtime\node.exe" (
  echo Extraia a pasta completa do ZIP antes de instalar.
  pause
  exit /b 1
)
echo Instalando ou atualizando o Mosaico 0.7.0 para este usuario do Windows...
"runtime\node.exe" --no-warnings "scripts\install.mjs"
if errorlevel 1 (
  echo A instalacao nao foi concluida. Leia a mensagem acima.
  echo Seus dados anteriores nao foram apagados.
)
pause
endlocal
