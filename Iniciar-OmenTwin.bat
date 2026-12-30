@echo off
chcp 65001 >nul
cd /d "%~dp0"
title OMEN Twin — Gemelo Digital 3D

if not exist "dist\index.html" (
  echo [OMEN Twin] Compilando proyecto por primera vez...
  call pnpm build
  if errorlevel 1 (
    echo [ERROR] Fallo la compilacion. Revisa los logs arriba.
    pause
    exit /b 1
  )
)

if not exist "dist-server\index.js" (
  echo [OMEN Twin] Compilando servidor...
  call pnpm build:server
  if errorlevel 1 (
    echo [ERROR] Fallo la compilacion del servidor.
    pause
    exit /b 1
  )
)

echo.
echo Iniciando OMEN Twin en http://localhost:4789 ...
echo (Se abrira el navegador automaticamente en 2 segundos)
echo.
start "" cmd /c "timeout /t 2 /nobreak >nul & start http://localhost:4789"
node dist-server\index.js
pause
