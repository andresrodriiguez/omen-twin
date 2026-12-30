@echo off
chcp 65001 >nul
cd /d "%~dp0"
title OMEN Twin (Admin — Teclado RGB HP OMEN)

:: Auto-elevate via UAC so HP WMI BIOS (root\wmi\hpqBIntM) can control physical 4-zone RGB
net session >nul 2>&1
if errorlevel 1 (
  echo Solicitando permisos de Administrador para sincronizar el teclado RGB fisico HP OMEN...
  powershell -NoProfile -Command "Start-Process -FilePath '%~f0' -Verb RunAs"
  exit /b 0
)

:: Stop any existing instance listening on port 4789 to avoid EADDRINUSE
powershell -NoProfile -Command "Get-NetTCPConnection -LocalPort 4789 -State Listen -ErrorAction SilentlyContinue | ForEach-Object { Stop-Process -Id $_.OwningProcess -Force -ErrorAction SilentlyContinue }"
timeout /t 1 /nobreak >nul

if not exist "dist\index.html" (
  echo [OMEN Twin] Compilando proyecto por primera vez...
  call pnpm build
  if errorlevel 1 (
    echo [ERROR] Fallo la compilacion.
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
echo Iniciando OMEN Twin en modo Administrador (RGB fisico HP OMEN activo)...
echo Local: http://localhost:4789
echo.
start "" cmd /c "timeout /t 2 /nobreak >nul & start http://localhost:4789"
node dist-server\index.js
pause
