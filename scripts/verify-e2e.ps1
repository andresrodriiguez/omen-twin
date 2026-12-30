# scripts/verify-e2e.ps1
# End-to-end verification against live HP OMEN 16 hardware on isolated port 4799.
# NEVER invokes sleep, shutdown, restart, lock, or process kill on real user processes.

$ErrorActionPreference = 'Stop'
$port = 4799
$baseUrl = "http://127.0.0.1:$port"
$wsUrl = "ws://127.0.0.1:$port/ws"

$env:PORT = "$port"
$proc = Start-Process -FilePath "node" -ArgumentList "dist-server/index.js" -PassThru -WindowStyle Hidden -RedirectStandardOutput (Join-Path $env:TEMP "omen-e2e-out.log") -RedirectStandardError (Join-Path $env:TEMP "omen-e2e-err.log")

try {
  # Wait up to 15s for server readiness
  $ready = $false
  for ($i = 0; $i -lt 30; $i++) {
    Start-Sleep -Milliseconds 500
    try {
      $r = Invoke-WebRequest -Uri "$baseUrl/api/info" -UseBasicParsing -TimeoutSec 2
      if ($r.StatusCode -eq 200) { $ready = $true; break }
    } catch {}
  }
  if (-not $ready) { throw "Server did not become ready on port $port" }
  Write-Host "[PASS] Server ready on $baseUrl"

  # 1. Static HTML & PWA manifest
  $root = Invoke-WebRequest -Uri "$baseUrl/" -UseBasicParsing
  if ($root.StatusCode -ne 200 -or $root.Content -notmatch "OMEN Twin") {
    throw "GET / did not return expected HTML"
  }
  $manifest = Invoke-WebRequest -Uri "$baseUrl/manifest.webmanifest" -UseBasicParsing
  $manifestText = if ($manifest.Content -is [byte[]]) { [System.Text.Encoding]::UTF8.GetString($manifest.Content) } else { [string]$manifest.Content }
  $manifestJson = $manifestText | ConvertFrom-Json
  if ($manifest.StatusCode -ne 200 -or $manifestJson.short_name -ne "OMEN Twin") {
    throw "GET /manifest.webmanifest invalid"
  }
  Write-Host "[PASS] Static HTML and PWA manifest verified"

  # 2. /api/info hardware, non-VPN LAN IP, QR code, and loopback PIN
  $info = Invoke-RestMethod -Uri "$baseUrl/api/info"
  if ($info.hardware.model -notmatch "OMEN") { throw "Unexpected model: $($info.hardware.model)" }
  if ($info.hardware.lanIp -like "10.2.*") { throw "LAN IP leaked VPN adapter: $($info.hardware.lanIp)" }
  if ($info.qrDataUrl -notlike "data:image/png;base64,*") { throw "QR data URL missing" }
  if ($info.pin -notmatch '^\d{4}$') { throw "Loopback PIN missing or invalid: $($info.pin)" }
  $realPin = $info.pin
  Write-Host "[PASS] /api/info verified (model=$($info.hardware.model), lanIp=$($info.hardware.lanIp), pin=$realPin)"

  # 3. Live WebSocket telemetry stream (>= 2 frames)
  Add-Type -AssemblyName System.Net.Http
  $ws = New-Object System.Net.WebSockets.ClientWebSocket
  $cts = New-Object System.Threading.CancellationTokenSource 18000
  $ws.ConnectAsync([Uri]$wsUrl, $cts.Token).Wait()

  $frames = @()
  $buf = New-Object byte[] 65536
  for ($attempt = 0; $attempt -lt 6 -and $frames.Count -lt 2; $attempt++) {
    $ms = New-Object System.IO.MemoryStream
    do {
      $seg = New-Object System.ArraySegment[byte] -ArgumentList @(,$buf)
      $res = $ws.ReceiveAsync($seg, $cts.Token).Result
      if ($res.Count -gt 0) { $ms.Write($buf, 0, $res.Count) }
    } while (-not $res.EndOfMessage)
    $text = [System.Text.Encoding]::UTF8.GetString($ms.ToArray())
    $ms.Dispose()
    if ($text.StartsWith("{")) {
      $parsed = $text | ConvertFrom-Json
      if ($parsed.type -eq "telemetry") { $frames += $parsed }
    }
  }
  $ws.CloseAsync([System.Net.WebSockets.WebSocketCloseStatus]::NormalClosure, "done", [System.Threading.CancellationToken]::None).Wait()

  if ($frames.Count -lt 2) { throw "Expected >= 2 WS telemetry frames, got $($frames.Count)" }
  $f = $frames[-1].frame
  if ($f.cpu.threads.Count -ne 16) { throw "Expected 16 CPU threads, got $($f.cpu.threads.Count)" }
  if ($f.gpu.vramTotalMB -lt 4000) { throw "Unexpected GPU VRAM total: $($f.gpu.vramTotalMB)" }
  if ($f.gpu.tempC -le 0) { throw "GPU tempC invalid: $($f.gpu.tempC)" }
  if ($f.ram.totalGB -le 14) { throw "RAM total invalid: $($f.ram.totalGB)" }
  if ($f.topProcesses.Count -lt 5) { throw "Expected >= 5 top processes, got $($f.topProcesses.Count)" }
  if ($f.system.brightnessPct -lt 0 -or $f.system.brightnessPct -gt 100) { throw "Brightness invalid" }
  if ($f.system.volumePct -lt 0 -or $f.system.volumePct -gt 100) { throw "Volume invalid" }
  Write-Host "[PASS] WS live telemetry verified: CPU=$($f.cpu.totalPct)% ($($f.cpu.tempC)C), GPU=$($f.gpu.tempC)C ($($f.gpu.vramUsedMB)/$($f.gpu.vramTotalMB) MiB), RAM=$($f.ram.usedGB)/$($f.ram.totalGB) GB, BAT=$($f.battery.pct)%, Bri=$($f.system.brightnessPct)%, Vol=$($f.system.volumePct)%, VPN=$($f.network.vpnActive)"

  # 4. History endpoint
  $hist = Invoke-RestMethod -Uri "$baseUrl/api/history"
  if ($hist.samples.Count -lt 1) { throw "Expected >= 1 history sample" }
  Write-Host "[PASS] /api/history verified (samples=$($hist.samples.Count))"

  # 5. Auth guards (must return 401 without token or with wrong PIN)
  $statusScreenNoAuth = 0
  try { Invoke-WebRequest -Uri "$baseUrl/api/screen" -UseBasicParsing | Out-Null } catch { $statusScreenNoAuth = [int]$_.Exception.Response.StatusCode }
  if ($statusScreenNoAuth -ne 401) { throw "Expected 401 for unauth /api/screen, got $statusScreenNoAuth" }

  $statusRulesNoAuth = 0
  try { Invoke-WebRequest -Uri "$baseUrl/api/rules" -Method POST -ContentType "application/json" -Body '{"type":"cancel_all"}' -UseBasicParsing | Out-Null } catch { $statusRulesNoAuth = [int]$_.Exception.Response.StatusCode }
  if ($statusRulesNoAuth -ne 401) { throw "Expected 401 for unauth /api/rules, got $statusRulesNoAuth" }

  $wrongPin = if ($realPin -eq "0000") { "9999" } else { "0000" }
  $statusWrongPin = 0
  try { Invoke-WebRequest -Uri "$baseUrl/api/auth/verify" -Method POST -ContentType "application/json" -Body "{`"pin`":`"$wrongPin`"}" -UseBasicParsing | Out-Null } catch { $statusWrongPin = [int]$_.Exception.Response.StatusCode }
  if ($statusWrongPin -ne 401) { throw "Expected 401 for wrong PIN, got $statusWrongPin" }
  Write-Host "[PASS] Auth guards verified (401 without token / wrong PIN)"

  # 6. Authenticated safe checks: live screen capture + countdown rule set/cancel
  $authResp = Invoke-RestMethod -Uri "$baseUrl/api/auth/verify" -Method POST -ContentType "application/json" -Body "{`"pin`":`"$realPin`"}"
  $headers = @{ Authorization = "Bearer $($authResp.token)" }

  $screenPath = Join-Path $env:TEMP "omen-e2e-screen.jpg"
  $screenResp = Invoke-WebRequest -Uri "$baseUrl/api/screen" -Headers $headers -OutFile $screenPath -PassThru -UseBasicParsing
  $screenLen = (Get-Item $screenPath).Length
  Remove-Item $screenPath -ErrorAction SilentlyContinue
  if ($screenResp.StatusCode -ne 200 -or $screenLen -lt 5000) {
    throw "Screen capture failed or too small ($screenLen bytes)"
  }
  Write-Host "[PASS] Live GDI screen capture verified ($screenLen bytes JPEG)"

  $setRule = Invoke-RestMethod -Uri "$baseUrl/api/rules" -Method POST -Headers $headers -ContentType "application/json" -Body '{"type":"set_countdown","action":"sleep","minutes":30}'
  if (-not $setRule.rules.countdown.enabled) { throw "Countdown rule did not enable" }
  $cancelRule = Invoke-RestMethod -Uri "$baseUrl/api/rules" -Method POST -Headers $headers -ContentType "application/json" -Body '{"type":"cancel_all"}'
  if ($cancelRule.rules.countdown.enabled) { throw "Countdown rule did not cancel" }
  Write-Host "[PASS] Rules API set/cancel verified safely"

  Write-Host ""
  Write-Host "ALL E2E LIVE HARDWARE CHECKS PASSED" -ForegroundColor Green
} finally {
  if ($proc -and -not $proc.HasExited) {
    Stop-Process -Id $proc.Id -Force -ErrorAction SilentlyContinue
  }
}
