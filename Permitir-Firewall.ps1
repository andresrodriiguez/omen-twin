# Permitir-Firewall.ps1
# Ejecuta este script en PowerShell como Administrador SOLO si tu movil en el mismo Wi-Fi no carga http://<IP>:4789

$ErrorActionPreference = 'Stop'
$ruleName = 'OMEN Twin Web Monitor (TCP 4789)'
$port = 4789

$isAdmin = ([Security.Principal.WindowsPrincipal] [Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
if (-not $isAdmin) {
  Write-Host "Este script requiere ejecutarse como Administrador." -ForegroundColor Yellow
  Write-Host "Abre PowerShell como Administrador y vuelve a ejecutar: .\Permitir-Firewall.ps1" -ForegroundColor Cyan
  exit 1
}

$existing = Get-NetFirewallRule -DisplayName $ruleName -ErrorAction SilentlyContinue
if ($existing) {
  Write-Host "La regla '$ruleName' ya existe. Actualizando perfil a Private..." -ForegroundColor Green
  Set-NetFirewallRule -DisplayName $ruleName -Profile Private -Enabled True | Out-Null
} else {
  New-NetFirewallRule `
    -DisplayName $ruleName `
    -Direction Inbound `
    -Action Allow `
    -Protocol TCP `
    -LocalPort $port `
    -Profile Private | Out-Null
  Write-Host "Regla creada: '$ruleName' (TCP $port, perfil Privado)." -ForegroundColor Green
}

Write-Host "Listo. Ahora prueba abrir la URL Wi-Fi o escanear el QR desde tu movil." -ForegroundColor Cyan
