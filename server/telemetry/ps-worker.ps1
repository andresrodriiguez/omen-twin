[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
[Console]::InputEncoding = [System.Text.Encoding]::UTF8
$ErrorActionPreference = 'SilentlyContinue'

Add-Type -AssemblyName System.Windows.Forms, System.Drawing

Add-Type -TypeDefinition @"
using System;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.IO;
using System.Runtime.InteropServices;
using System.Text;
using System.Windows.Forms;

[Guid("5CDF2C82-841E-4546-9722-0CF74078229A"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IAudioEndpointVolume {
  int RegisterControlChangeNotify(IntPtr pNotify);
  int UnregisterControlChangeNotify(IntPtr pNotify);
  int GetChannelCount(out uint pnChannelCount);
  int SetMasterVolumeLevel(float fLevelDB, Guid pguidEventContext);
  int SetMasterVolumeLevelScalar(float fLevel, Guid pguidEventContext);
  int GetMasterVolumeLevel(out float pfLevelDB);
  int GetMasterVolumeLevelScalar(out float pfLevel);
  int SetChannelVolumeLevel(uint nChannel, float fLevelDB, Guid pguidEventContext);
  int SetChannelVolumeLevelScalar(uint nChannel, float fLevel, Guid pguidEventContext);
  int GetChannelVolumeLevel(uint nChannel, out float pfLevelDB);
  int GetChannelVolumeLevelScalar(uint nChannel, out float pfLevel);
  int SetMute([MarshalAs(UnmanagedType.Bool)] bool bMute, Guid pguidEventContext);
  int GetMute(out bool pbMute);
}

[Guid("D666063F-1587-4E43-81F1-B948E807363F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IMMDevice {
  int Activate(ref Guid iid, int dwClsCtx, IntPtr pActivationParams, [MarshalAs(UnmanagedType.IUnknown)] out object ppInterface);
}

[Guid("A95664D2-9614-4F35-A746-DE8DB63617E6"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IMMDeviceEnumerator {
  int EnumAudioEndpoints(int dataFlow, int dwStateMask, out IntPtr ppDevices);
  int GetDefaultAudioEndpoint(int dataFlow, int role, out IMMDevice ppEndpoint);
}

[ComImport, Guid("BCDE0395-E52F-467C-8E3D-C4579291692E")]
class MMDeviceEnumeratorComObject {}

public class OmenAudio {
  private static IAudioEndpointVolume GetEndpoint() {
    var enumerator = (IMMDeviceEnumerator)(new MMDeviceEnumeratorComObject());
    IMMDevice dev;
    enumerator.GetDefaultAudioEndpoint(0, 1, out dev);
    Guid iid = typeof(IAudioEndpointVolume).GUID;
    object obj;
    dev.Activate(ref iid, 23, IntPtr.Zero, out obj);
    return (IAudioEndpointVolume)obj;
  }

  public static int GetVolume() {
    float level;
    GetEndpoint().GetMasterVolumeLevelScalar(out level);
    return (int)Math.Max(0, Math.Min(100, Math.Round(level * 100.0)));
  }

  public static bool GetMute() {
    bool mute;
    GetEndpoint().GetMute(out mute);
    return mute;
  }

  public static void SetVolume(int percent) {
    float scalar = Math.Max(0f, Math.Min(1f, percent / 100f));
    GetEndpoint().SetMasterVolumeLevelScalar(scalar, Guid.Empty);
  }

  public static void SetMute(bool muted) {
    GetEndpoint().SetMute(muted, Guid.Empty);
  }
}

public class OmenWin {
  [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern int GetWindowText(IntPtr hWnd, StringBuilder text, int count);
  [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint lpdwProcessId);
  [DllImport("user32.dll")] public static extern IntPtr SendMessage(IntPtr hWnd, uint Msg, IntPtr wParam, IntPtr lParam);
  [DllImport("gdi32.dll")] public static extern int GetDeviceCaps(IntPtr hdc, int nIndex);
  [DllImport("user32.dll")] public static extern IntPtr GetDC(IntPtr hWnd);
  [DllImport("user32.dll")] public static extern int ReleaseDC(IntPtr hWnd, IntPtr hDC);

  public static uint ActivePid() {
    IntPtr h = GetForegroundWindow();
    if (h == IntPtr.Zero) return 0;
    uint pid;
    GetWindowThreadProcessId(h, out pid);
    return pid;
  }

  public static string ActiveTitle() {
    IntPtr h = GetForegroundWindow();
    if (h == IntPtr.Zero) return "";
    StringBuilder sb = new StringBuilder(256);
    GetWindowText(h, sb, 256);
    return sb.ToString();
  }

  public static void TurnOffScreen() {
    SendMessage((IntPtr)0xFFFF, 0x0112, (IntPtr)0xF170, (IntPtr)2);
  }

  public static string CaptureJpegBase64(int maxWidth, long quality) {
    IntPtr hdc = GetDC(IntPtr.Zero);
    int physW = GetDeviceCaps(hdc, 118); // DESKTOPHORZRES
    int physH = GetDeviceCaps(hdc, 117); // DESKTOPVERTREZ
    ReleaseDC(IntPtr.Zero, hdc);
    if (physW <= 0 || physH <= 0) {
      var b = Screen.PrimaryScreen.Bounds;
      physW = b.Width;
      physH = b.Height;
    }

    using (var bmp = new Bitmap(physW, physH, PixelFormat.Format24bppRgb)) {
      using (var g = Graphics.FromImage(bmp)) {
        g.CopyFromScreen(0, 0, 0, 0, new Size(physW, physH), CopyPixelOperation.SourceCopy);
      }

      int outW = physW;
      int outH = physH;
      if (physW > maxWidth) {
        outW = maxWidth;
        outH = Math.Max(1, (int)Math.Round(physH * ((double)maxWidth / physW)));
      }

      using (var resized = new Bitmap(outW, outH, PixelFormat.Format24bppRgb)) {
        using (var g2 = Graphics.FromImage(resized)) {
          g2.InterpolationMode = InterpolationMode.Bilinear;
          g2.DrawImage(bmp, 0, 0, outW, outH);
        }

        ImageCodecInfo jpegEncoder = null;
        foreach (var codec in ImageCodecInfo.GetImageEncoders()) {
          if (codec.FormatID == ImageFormat.Jpeg.Guid) { jpegEncoder = codec; break; }
        }

        using (var ms = new MemoryStream()) {
          if (jpegEncoder != null) {
            var ep = new EncoderParameters(1);
            ep.Param[0] = new EncoderParameter(System.Drawing.Imaging.Encoder.Quality, quality);
            resized.Save(ms, jpegEncoder, ep);
          } else {
            resized.Save(ms, ImageFormat.Jpeg);
          }
          return Convert.ToBase64String(ms.ToArray());
        }
      }
    }
  }
}
"@ -ReferencedAssemblies System.Windows.Forms, System.Drawing

$script:tickCount = 0
$script:cachedWifi = @{ ssid = "Wi-Fi"; signal = 0; linkMbps = 0 }
$script:cachedDisk = @{ usedGB = 0.0; totalGB = 476.0 }
$script:cachedFullWh = 73.4
$script:prevProcCpu = @{}
$script:prevTickTime = [DateTime]::UtcNow
$script:numCpus = [Environment]::ProcessorCount
if ($script:numCpus -lt 1) { $script:numCpus = 1 }

function Refresh-Wifi {
  $ssid = "Wi-Fi"
  $signal = 0
  $linkMbps = 0
  try {
    $lines = netsh wlan show interfaces
    foreach ($line in $lines) {
      $trim = $line.Trim()
      if ($trim -match '^\s*SSID\s*:\s*(.+)$') {
        $v = $Matches[1].Trim()
        if ($v.Length -gt 0) { $ssid = $v }
      } elseif ($trim -match '(?i)(signal|se.al)\s*:\s*(\d+)\s*%') {
        $signal = [int]$Matches[2]
      } elseif ($trim -match '(?i)(receive rate|velocidad de recepci.n)[^:]*:\s*([\d\.]+)') {
        $linkMbps = [int][Math]::Round([double]$Matches[2])
      }
    }
  } catch {}
  $script:cachedWifi = @{ ssid = $ssid; signal = $signal; linkMbps = $linkMbps }
}

function Refresh-DiskSpace {
  try {
    $d = Get-CimInstance Win32_LogicalDisk -Filter "DeviceID='C:'"
    if ($d) {
      $total = [double]$d.Size / 1GB
      $free = [double]$d.FreeSpace / 1GB
      $script:cachedDisk = @{
        usedGB = [Math]::Round([Math]::Max(0, $total - $free), 1)
        totalGB = [Math]::Round($total, 1)
      }
    }
  } catch {}
}

function Refresh-BatteryFull {
  try {
    $bf = Get-CimInstance -Namespace root\wmi -ClassName BatteryFullChargedCapacity | Select-Object -First 1
    if ($bf -and [double]$bf.FullChargedCapacity -gt 1000) {
      $script:cachedFullWh = [Math]::Round([double]$bf.FullChargedCapacity / 1000.0, 1)
    }
  } catch {}
}

function Test-IsAdmin {
  try {
    $wp = New-Object Security.Principal.WindowsPrincipal([Security.Principal.WindowsIdentity]::GetCurrent())
    return $wp.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
  } catch {
    return $false
  }
}

function Test-OmenRgbWmi {
  if (-not (Test-IsAdmin)) { return $false }
  try {
    $inst = Get-CimInstance -Namespace root\wmi -ClassName hpqBIntM -ErrorAction Stop | Select-Object -First 1
    return ($null -ne $inst)
  } catch {
    return $false
  }
}

function Set-OmenKeyboardZones([object[]]$zones) {
  if (-not (Test-IsAdmin)) {
    return @{
      ok = $false
      requiresAdmin = $true
      error = "Requiere iniciar como Administrador (Iniciar-OmenTwin-Admin.bat) para controlar el teclado físico HP OMEN."
    }
  }
  $bios = Get-WmiObject -Namespace root\wmi -Class hpqBIntM -ErrorAction Stop | Select-Object -First 1
  if (-not $bios) {
    return @{ ok = $false; error = "Interfaz WMI hpqBIntM no disponible en este equipo." }
  }
  $inClass = [wmiclass]'root\wmi:hpqBDataIn'
  $sign = [byte[]][System.Text.Encoding]::ASCII.GetBytes('SECU')

  # 1. GetColorTable (Command = 0x20009 / 131081, CommandType = 2)
  $getIn = $inClass.CreateInstance()
  $getIn.Sign = $sign
  $getIn.Command = [uint32]131081
  $getIn.CommandType = [uint32]2
  $getIn.Size = [uint32]0
  $getIn.hpqBData = New-Object byte[] 128

  $getParams = $bios.GetMethodParameters('hpqBIOSInt128')
  $getParams.InData = $getIn
  $getOut = $bios.InvokeMethod('hpqBIOSInt128', $getParams, $null)
  $outData = $getOut.OutData
  if (-not $outData -or $outData.rwReturnCode -ne 0) {
    $rc = if ($outData) { $outData.rwReturnCode } else { 'null' }
    return @{ ok = $false; error = "BIOS GetColorTable devolvió código $rc" }
  }

  # 2. Modify 4 RGB zones starting at byte offset 25
  $buf = New-Object byte[] 128
  $src = [byte[]]$outData.Data
  $copyLen = [Math]::Min(128, $src.Length)
  [Array]::Copy($src, $buf, $copyLen)
  for ($z = 0; $z -lt 4; $z++) {
    $rgb = $zones[$z]
    $buf[25 + $z * 3]     = [byte][Math]::Max(0, [Math]::Min(255, [int]$rgb[0]))
    $buf[25 + $z * 3 + 1] = [byte][Math]::Max(0, [Math]::Min(255, [int]$rgb[1]))
    $buf[25 + $z * 3 + 2] = [byte][Math]::Max(0, [Math]::Min(255, [int]$rgb[2]))
  }

  # 3. SetColorTable (Command = 131081, CommandType = 3)
  $setIn = $inClass.CreateInstance()
  $setIn.Sign = $sign
  $setIn.Command = [uint32]131081
  $setIn.CommandType = [uint32]3
  $setIn.Size = [uint32]128
  $setIn.hpqBData = $buf

  $setParams = $bios.GetMethodParameters('hpqBIOSInt128')
  $setParams.InData = $setIn
  $setOut = $bios.InvokeMethod('hpqBIOSInt128', $setParams, $null)
  $setData = $setOut.OutData
  if (-not $setData -or $setData.rwReturnCode -ne 0) {
    $rc = if ($setData) { $setData.rwReturnCode } else { 'null' }
    return @{ ok = $false; error = "BIOS SetColorTable devolvió código $rc" }
  }
  return @{ ok = $true; appliedToHardware = $true }
}

function Emit-Json($obj) {
  $json = $obj | ConvertTo-Json -Compress -Depth 6
  [Console]::Out.WriteLine($json)
  [Console]::Out.Flush()
}

while ($true) {
  $line = [Console]::In.ReadLine()
  if ($null -eq $line) { break }
  if ($line.Trim().Length -eq 0) { continue }

  $req = $null
  try {
    $req = $line | ConvertFrom-Json
  } catch {
    continue
  }

  $id = $req.id
  $cmd = $req.cmd

  try {
    switch ($cmd) {
      'static' {
        $cs = Get-CimInstance Win32_ComputerSystem | Select-Object -First 1
        $bb = Get-CimInstance Win32_BaseBoard | Select-Object -First 1
        $bios = Get-CimInstance Win32_BIOS | Select-Object -First 1
        $cpu = Get-CimInstance Win32_Processor | Select-Object -First 1
        $os = Get-CimInstance Win32_OperatingSystem | Select-Object -First 1
        $gpus = @(Get-CimInstance Win32_VideoController | ForEach-Object { [string]$_.Name })
        $ramSlots = @(Get-CimInstance Win32_PhysicalMemory | ForEach-Object {
          @{
            locator = [string]$_.DeviceLocator
            manufacturer = [string]$_.Manufacturer
            partNumber = ([string]$_.PartNumber).Trim()
            capacityGB = [Math]::Round([double]$_.Capacity / 1GB, 1)
            speedMTs = [int]($_.ConfiguredClockSpeed)
          }
        })
        $disks = @(Get-PhysicalDisk | ForEach-Object {
          @{
            model = [string]$_.FriendlyName
            sizeGB = [Math]::Round([double]$_.Size / 1e9, 1)
            busType = [string]$_.BusType
            health = [string]$_.HealthStatus
          }
        })
        $designWh = 73.4
        $sd = Get-CimInstance -Namespace root\wmi -ClassName BatteryStaticData | Select-Object -First 1
        if ($sd -and [double]$sd.DesignedCapacity -gt 1000) {
          $designWh = [Math]::Round([double]$sd.DesignedCapacity / 1000.0, 1)
        } else {
          Refresh-BatteryFull
          $designWh = $script:cachedFullWh
        }
        Refresh-BatteryFull
        Refresh-DiskSpace
        Refresh-Wifi

        Emit-Json @{
          id = $id
          ok = $true
          data = @{
            manufacturer = [string]$cs.Manufacturer
            model = [string]$cs.Model
            motherboard = (([string]$bb.Manufacturer + " " + [string]$bb.Product).Trim()) -replace '^HP HP ', 'HP '
            bios = [string]$bios.SMBIOSBIOSVersion
            cpuName = ([string]$cpu.Name).Trim()
            cpuCores = [int]$cpu.NumberOfCores
            cpuThreads = [int]$cpu.NumberOfLogicalProcessors
            cpuMaxClockMHz = [int]$cpu.MaxClockSpeed
            gpus = $gpus
            ramSlots = $ramSlots
            storage = $disks
            batteryDesignWh = $designWh
            osCaption = [string]$os.Caption
            isAdmin = (Test-IsAdmin)
            omenRgbAvailable = (Test-OmenRgbWmi)
          }
        }
      }

      'tick' {
        $script:tickCount++
        if ($script:tickCount % 5 -eq 0) { Refresh-Wifi }
        if ($script:tickCount % 30 -eq 0) {
          Refresh-DiskSpace
          Refresh-BatteryFull
        }

        $now = [DateTime]::UtcNow
        $dtSec = ($now - $script:prevTickTime).TotalSeconds
        if ($dtSec -lt 0.25) { $dtSec = 1.0 }
        $script:prevTickTime = $now

        # ACPI Thermal Zone
        $acpiTemp = $null
        try {
          $zones = @(Get-CimInstance Win32_PerfFormattedData_Counters_ThermalZoneInformation)
          $best = $null
          foreach ($z in $zones) {
            if ($z.HighPrecisionTemperature) {
              $c = ([double]$z.HighPrecisionTemperature / 10.0) - 273.15
              if ($c -ge 15 -and $c -le 115) {
                if ([string]$z.Name -match 'THRM') {
                  $best = [Math]::Round($c, 1)
                  break
                }
                if ($null -eq $best -or $c -gt $best) { $best = [Math]::Round($c, 1) }
              }
            }
          }
          $acpiTemp = $best
        } catch {}

        # Disk I/O
        $readMBs = 0.0; $writeMBs = 0.0; $diskPct = 0.0
        try {
          $pd = Get-CimInstance Win32_PerfFormattedData_PerfDisk_PhysicalDisk -Filter "Name='_Total'" | Select-Object -First 1
          if ($pd) {
            $readMBs = [Math]::Round([double]$pd.DiskReadBytesPersec / 1MB, 1)
            $writeMBs = [Math]::Round([double]$pd.DiskWriteBytesPersec / 1MB, 1)
            $diskPct = [Math]::Round([Math]::Min(100, [double]$pd.PercentDiskTime), 1)
          }
        } catch {}

        # Battery
        $batPct = 0; $charging = $false; $discharging = $false; $acOnline = $false
        $remWh = 0.0; $voltV = 0.0; $rawChargeRate = 0; $rawDischargeRate = 0
        try {
          $wb = Get-CimInstance Win32_Battery | Select-Object -First 1
          if ($wb) {
            $batPct = [int]$wb.EstimatedChargeRemaining
            $st = [int]$wb.BatteryStatus
            $acOnline = ($st -in @(2, 6, 7, 8, 9))
            $charging = ($st -in @(2, 6, 7, 8))
            $discharging = ($st -eq 1)
          }
        } catch {}
        try {
          $bs = Get-CimInstance -Namespace root\wmi -ClassName BatteryStatus | Select-Object -First 1
          if ($bs) {
            $charging = [bool]$bs.Charging
            $discharging = [bool]$bs.Discharging
            $acOnline = [bool]$bs.PowerOnline
            $remWh = [Math]::Round([double]$bs.RemainingCapacity / 1000.0, 1)
            $voltV = [Math]::Round([double]$bs.Voltage / 1000.0, 2)
            $rawChargeRate = [int64]$bs.ChargeRate
            $rawDischargeRate = [int64]$bs.DischargeRate
          } else {
            $remWh = [Math]::Round($script:cachedFullWh * $batPct / 100.0, 1)
          }
        } catch {}

        # Network stats (separate physical Wi-Fi/Ethernet from VPN tunnel)
        $rxBytes = [int64]0; $txBytes = [int64]0
        $vpnActive = $false; $vpnName = ""
        try {
          $adapters = @(Get-NetAdapter | Where-Object { $_.Status -eq 'Up' })
          $upMap = @{}
          foreach ($a in $adapters) {
            $upMap[$a.Name] = $true
            if ($a.Name -match '(?i)(proton|wireguard|tailscale|openvpn|nordlynx)') {
              $vpnActive = $true
              $vpnName = [string]$a.Name
            }
          }
          $stats = @(Get-NetAdapterStatistics)
          foreach ($s in $stats) {
            if (-not $upMap.ContainsKey($s.Name)) { continue }
            if ($s.Name -match '(?i)(proton|wireguard|tailscale|openvpn|nordlynx|loopback)') { continue }
            $rxBytes += [int64]$s.ReceivedBytes
            $txBytes += [int64]$s.SentBytes
          }
        } catch {}

        # Brightness
        $brightness = 50
        try {
          $br = Get-CimInstance -Namespace root\wmi -ClassName WmiMonitorBrightness | Select-Object -First 1
          if ($br) { $brightness = [int]$br.CurrentBrightness }
        } catch {}

        # Audio
        $volume = 0; $muted = $false
        try {
          $volume = [OmenAudio]::GetVolume()
          $muted = [OmenAudio]::GetMute()
        } catch {}

        # Active Window
        $activePid = [uint32]0; $activeTitle = ""; $activeProc = ""
        try {
          $activePid = [OmenWin]::ActivePid()
          $activeTitle = [OmenWin]::ActiveTitle()
          if ($activePid -gt 0) {
            $ap = Get-Process -Id $activePid -ErrorAction SilentlyContinue
            if ($ap) { $activeProc = [string]$ap.ProcessName }
          }
        } catch {}

        # Top 10 processes by CPU delta, tie-break RAM
        $topProcs = @()
        try {
          $nextCpu = @{}
          $allProcs = Get-Process | Where-Object { $_.Id -gt 4 }
          $list = New-Object System.Collections.Generic.List[object]
          foreach ($p in $allProcs) {
            $pidKey = [string]$p.Id
            $cpuSec = 0.0
            try { if ($null -ne $p.CPU) { $cpuSec = [double]$p.CPU } } catch {}
            $nextCpu[$pidKey] = $cpuSec
            $pct = 0.0
            if ($script:prevProcCpu.ContainsKey($pidKey)) {
              $delta = $cpuSec - [double]$script:prevProcCpu[$pidKey]
              if ($delta -gt 0) {
                $pct = [Math]::Min(100.0, ($delta / ($dtSec * $script:numCpus)) * 100.0)
              }
            }
            $ramMB = [Math]::Round([double]$p.WorkingSet64 / 1MB, 1)
            $list.Add([PSCustomObject]@{
              pid = [int]$p.Id
              name = [string]$p.ProcessName
              cpuPct = [Math]::Round($pct, 1)
              ramMB = $ramMB
            })
          }
          $script:prevProcCpu = $nextCpu
          $topProcs = @($list | Sort-Object @{Expression='cpuPct';Descending=$true}, @{Expression='ramMB';Descending=$true} | Select-Object -First 10)
        } catch {}

        Emit-Json @{
          id = $id
          ok = $true
          data = @{
            acpiTempC = $acpiTemp
            diskUsedGB = $script:cachedDisk.usedGB
            diskTotalGB = $script:cachedDisk.totalGB
            diskReadMBs = $readMBs
            diskWriteMBs = $writeMBs
            diskActivePct = $diskPct
            batteryPct = $batPct
            charging = $charging
            discharging = $discharging
            acOnline = $acOnline
            remainingWh = $remWh
            fullChargeWh = $script:cachedFullWh
            voltageV = $voltV
            rawChargeRate = $rawChargeRate
            rawDischargeRate = $rawDischargeRate
            rxBytes = $rxBytes
            txBytes = $txBytes
            vpnActive = $vpnActive
            vpnName = $vpnName
            wifiSsid = $script:cachedWifi.ssid
            wifiSignalPct = $script:cachedWifi.signal
            wifiLinkMbps = $script:cachedWifi.linkMbps
            brightnessPct = $brightness
            volumePct = $volume
            muted = $muted
            activeAppTitle = $activeTitle
            activeProcessName = $activeProc
            topProcesses = $topProcs
          }
        }
      }

      'set_brightness' {
        $val = [Math]::Max(0, [Math]::Min(100, [int]$req.value))
        $m = Get-CimInstance -Namespace root\wmi -ClassName WmiMonitorBrightnessMethods | Select-Object -First 1
        if ($m) {
          Invoke-CimMethod -InputObject $m -MethodName WmiSetBrightness -Arguments @{ Timeout = [uint32]1; Brightness = [byte]$val } | Out-Null
          Emit-Json @{ id = $id; ok = $true; value = $val }
        } else {
          Emit-Json @{ id = $id; ok = $false; error = "Control de brillo no disponible en este monitor." }
        }
      }

      'set_volume' {
        $val = [Math]::Max(0, [Math]::Min(100, [int]$req.value))
        [OmenAudio]::SetVolume($val)
        Emit-Json @{ id = $id; ok = $true; value = $val }
      }

      'set_mute' {
        $muted = [bool]$req.value
        [OmenAudio]::SetMute($muted)
        Emit-Json @{ id = $id; ok = $true; muted = $muted }
      }

      'set_keyboard_rgb' {
        $zones = @($req.zones)
        if ($zones.Count -ne 4) {
          Emit-Json @{ id = $id; ok = $false; error = "Se requieren exactamente 4 zonas RGB." }
          continue
        }
        $res = Set-OmenKeyboardZones $zones
        $res.id = $id
        Emit-Json $res
      }

      'capture_screen' {
        $b64 = [OmenWin]::CaptureJpegBase64(960, 70)
        Emit-Json @{ id = $id; ok = $true; jpegBase64 = $b64 }
      }

      'power' {
        $action = [string]$req.action
        switch ($action) {
          'screen_off' { [OmenWin]::TurnOffScreen() }
          'lock' { Start-Process rundll32.exe -ArgumentList 'user32.dll,LockWorkStation' -NoNewWindow }
          'sleep' { [System.Windows.Forms.Application]::SetSuspendState('Suspend', $false, $false) | Out-Null }
          'restart' { shutdown /r /t 5 | Out-Null }
          'shutdown' { shutdown /s /t 5 | Out-Null }
          'cancel_shutdown' { shutdown /a 2>$null | Out-Null }
          default {
            Emit-Json @{ id = $id; ok = $false; error = "Acción no válida: $action" }
            continue
          }
        }
        Emit-Json @{ id = $id; ok = $true; action = $action }
      }

      'kill_process' {
        $targetPid = [int]$req.pid
        $selfPid = [int]$req.selfPid
        if ($targetPid -le 4 -or $targetPid -eq $selfPid) {
          Emit-Json @{ id = $id; ok = $false; error = "No se puede cerrar un proceso crítico o el propio monitor." }
          continue
        }
        $proc = Get-Process -Id $targetPid -ErrorAction SilentlyContinue
        if (-not $proc) {
          Emit-Json @{ id = $id; ok = $false; error = "Proceso no encontrado." }
          continue
        }
        $pn = $proc.ProcessName.ToLower()
        if ($pn -match '^(csrss|wininit|lsass|smss|services|winlogon|dwm|system)$') {
          Emit-Json @{ id = $id; ok = $false; error = "Proceso protegido del sistema." }
          continue
        }
        Stop-Process -Id $targetPid -Force -ErrorAction Stop
        Emit-Json @{ id = $id; ok = $true; pid = $targetPid }
      }

      default {
        Emit-Json @{ id = $id; ok = $false; error = "Comando desconocido: $cmd" }
      }
    }
  } catch {
    Emit-Json @{ id = $id; ok = $false; error = [string]$_.Exception.Message }
  }
}
