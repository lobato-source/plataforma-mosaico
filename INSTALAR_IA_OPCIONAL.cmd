@echo off
setlocal EnableExtensions DisableDelayedExpansion
cd /d "%~dp0"
title Mosaico - Instalacao opcional do Lupi
echo.
echo MOSAICO   -   Lupi e OpenClaw   -   Windows x64
echo Este instalador e opcional. O diario funciona sem a IA.
echo Feche o Mosaico antes de continuar. E necessario acesso a internet.
echo.
if not defined LOCALAPPDATA goto :missing
if not exist "ia-openclaw\openclaw.json" goto :missing
if not exist "scripts\install-ia.mjs" goto :missing
if not exist "%LOCALAPPDATA%\Mosaico\programa\INICIAR_MOSAICO.cmd" goto :missing
where.exe node.exe >nul 2>&1
if errorlevel 1 goto :node
where.exe npm.cmd >nul 2>&1
if errorlevel 1 goto :node
node.exe -e "const [a,b]=process.versions.node.split('.').map(Number);process.exit(process.arch==='x64'&&((a===24&&b>=16)||(a===26&&b>=1)||a>26)?0:1)"
if errorlevel 1 goto :node
echo Node.js e npm localizados.
node.exe --version
node.exe --no-warnings "scripts\install-ia.mjs" --check
if errorlevel 1 goto :failure
where.exe ollama.exe >nul 2>&1
if errorlevel 1 (
  echo Ollama nao encontrado. Para o modo local, instale em https://ollama.com/download/windows
  echo Voce tambem pode usar um provedor de nuvem com uma chave propria.
  choice /C SN /N /M "Continuar mesmo sem Ollama? [S/N] "
  if errorlevel 2 goto :cancel
  if not errorlevel 1 goto :cancel
) else (
  echo Ollama localizado. Para ver seus modelos, execute ollama list.
)
echo.
echo Sera executado npm install -g openclaw. A versao global anterior pode ser atualizada.
echo O perfil do Lupi sera separado do seu perfil padrao do OpenClaw.
echo O gateway iniciara em segundo plano no computador, porta 18789, ao abrir o Mosaico.
echo Nenhuma chave sera pedida aqui. Nenhum modelo sera baixado automaticamente.
choice /C SN /N /M "Deseja instalar o modulo opcional? [S/N] "
if errorlevel 2 goto :cancel
if not errorlevel 1 goto :cancel
call npm.cmd install -g openclaw
if errorlevel 1 goto :failure
set "MOSAICO_NPM_ROOT="
for /f "delims=" %%I in ('npm.cmd root -g') do set "MOSAICO_NPM_ROOT=%%I"
if not defined MOSAICO_NPM_ROOT goto :failure
node.exe --no-warnings "scripts\install-ia.mjs"
if errorlevel 1 goto :failure
echo.
echo Pronto. Abra o Mosaico. Entre como administrador e use Configuracoes.
echo Em Assistente IA (OpenClaw), salve o modo e clique em Testar Conexao.
echo Para o modelo sugerido, execute ollama pull qwen2.5:7b se ainda nao o possui.
pause
exit /b 0
:node
echo Instale o Node.js x64 com npm em https://nodejs.org/ e abra este instalador novamente.
echo Use a versao 24.16+ da linha 24 ou 26.1+ da linha 26. A copia interna do diario nao inclui npm.
goto :failure
:missing
echo Extraia o pacote completo e execute INSTALAR_MOSAICO.cmd antes desta etapa.
:failure
echo A instalacao da IA nao foi concluida. O diario permanece disponivel.
pause
exit /b 1
:cancel
echo Instalacao opcional cancelada.
pause
exit /b 0
