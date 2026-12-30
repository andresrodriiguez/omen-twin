export interface RamSlotStatic {
  locator: string;
  manufacturer: string;
  partNumber: string;
  capacityGB: number;
  speedMTs: number;
}

export interface StorageStatic {
  model: string;
  sizeGB: number;
  busType: string;
  health: string;
}

export interface HardwareInfo {
  manufacturer: string;
  model: string;
  motherboard: string;
  bios: string;
  cpuName: string;
  cpuCores: number;
  cpuThreads: number;
  cpuMaxClockMHz: number;
  gpus: string[];
  ramSlots: RamSlotStatic[];
  storage: StorageStatic[];
  batteryDesignWh: number;
  osCaption: string;
  lanIp: string;
  port: number;
}

export interface RamSlotLive {
  label: string;
  manufacturer: string;
  capacityGB: number;
  speedMTs: number;
  tempC: number | null;
}

export interface CpuMetrics {
  totalPct: number;
  perfPct: number;
  tempC: number;
  tempSource: 'acpi' | 'lhm';
  watts: number | null;
  threads: number[];
}

export interface GpuMetrics {
  name: string;
  active: boolean;
  tempC: number;
  utilPct: number;
  memUtilPct: number;
  vramUsedMB: number;
  vramTotalMB: number;
  powerW: number | null;
  coreClockMHz: number | null;
  memClockMHz: number | null;
  source: 'nvidia-smi' | 'unavailable';
}

export interface RamMetrics {
  usedGB: number;
  totalGB: number;
  pct: number;
  slots: RamSlotLive[];
}

export interface StorageMetrics {
  drive: string;
  usedGB: number;
  totalGB: number;
  readMBs: number;
  writeMBs: number;
  activePct: number;
  tempC: number | null;
}

export interface FanMetric {
  name: string;
  rpm: number;
  pct: number;
  estimated: boolean;
}

export interface BatteryMetrics {
  pct: number;
  charging: boolean;
  discharging: boolean;
  acOnline: boolean;
  remainingWh: number;
  fullChargeWh: number;
  designWh: number;
  healthPct: number;
  voltageV: number;
  dischargeW: number | null;
  estimatedMinutes: number | null;
}

export interface NetworkMetrics {
  wifiSsid: string;
  wifiSignalPct: number;
  wifiLinkMbps: number;
  downMbps: number;
  upMbps: number;
  vpnActive: boolean;
  vpnName: string;
}

export interface SystemControlMetrics {
  brightnessPct: number;
  volumePct: number;
  muted: boolean;
  activeAppTitle: string;
  activeProcessName: string;
  uptimeSec: number;
}

export interface ProcessMetric {
  pid: number;
  name: string;
  cpuPct: number;
  ramMB: number;
}

export interface TelemetryFrame {
  timestamp: number;
  status: 'ok' | 'busy' | 'hot';
  sensorSource: 'standard' | 'lhm';
  cpu: CpuMetrics;
  gpu: GpuMetrics;
  ram: RamMetrics;
  storage: StorageMetrics;
  fans: FanMetric[];
  battery: BatteryMetrics;
  network: NetworkMetrics;
  system: SystemControlMetrics;
  topProcesses: ProcessMetric[];
}

export interface HistorySample {
  timestamp: number;
  cpuPct: number;
  cpuTempC: number;
  gpuTempC: number;
  gpuPct: number;
  gpuWatts: number;
  ramPct: number;
  fanLeftPct: number;
  fanRightPct: number;
  batteryPct: number;
  downMbps: number;
  upMbps: number;
  activeApp: string;
}

export interface SessionPeaks {
  startedAt: number;
  cpuTempMax: number;
  gpuTempMax: number;
  cpuLoadMax: number;
  gpuPowerMax: number;
  ramPctMax: number;
  downMbpsMax: number;
}

export type PowerRuleAction = 'screen_off' | 'sleep' | 'shutdown';

export interface CountdownRule {
  enabled: boolean;
  action: PowerRuleAction;
  endsAt: number | null;
  remainingSec: number;
}

export interface IdleRule {
  enabled: boolean;
  action: PowerRuleAction;
  maxNetMBs: number;
  maxCpuPct: number;
  durationMin: number;
  idleElapsedSec: number;
  triggered: boolean;
}

export interface SmartRuleState {
  countdown: CountdownRule;
  idle: IdleRule;
}

export interface AlertEvent {
  id: string;
  kind: 'gpu_temp' | 'cpu_temp' | 'battery_low' | 'battery_high' | 'rule_triggered';
  message: string;
  timestamp: number;
}

export interface WsPayload {
  type: 'telemetry';
  frame: TelemetryFrame;
  peaks: SessionPeaks;
  rules: SmartRuleState;
  alerts: AlertEvent[];
}

export interface RgbHardwareStatus {
  supported: boolean;
  isAdmin: boolean;
  wmiAvailable: boolean;
}

export interface InfoResponse {
  hardware: HardwareInfo;
  localUrl: string;
  lanUrl: string;
  qrDataUrl: string;
  sensorSource: 'standard' | 'lhm';
  authRequired: boolean;
  rgbHardware: RgbHardwareStatus;
  pin?: string;
}
