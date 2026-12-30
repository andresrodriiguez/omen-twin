import os from 'os';
import type {
  AlertEvent,
  FanMetric,
  HardwareInfo,
  RamSlotLive,
  RgbHardwareStatus,
  TelemetryFrame,
} from '../types';
import { HistoryStore } from './history';
import { LhmPoller } from './lhm';
import { NvidiaMonitor } from './nvidia';
import { PsWorkerClient } from './ps-client';
import { RulesEngine } from '../rules';

interface CpuTimesSnapshot {
  idle: number;
  total: number;
}

export function filterBatteryRateWatts(rawMw: number | null | undefined): number | null {
  if (typeof rawMw !== 'number' || !Number.isFinite(rawMw)) return null;
  if (rawMw <= 0 || rawMw >= 500_000) return null;
  return Math.round((rawMw / 1000) * 10) / 10;
}

function estimateFanPct(tempC: number, loadPct: number): number {
  const tempCurve = Math.max(0, Math.min(1, (tempC - 34) / 56)) * 100;
  const loadBoost = Math.max(0, Math.min(22, loadPct * 0.25));
  return Math.round(Math.max(18, Math.min(100, Math.max(18, tempCurve) + loadBoost * 0.4)) * 10) / 10;
}

function round1(v: number): number {
  return Math.round(v * 10) / 10;
}

function readCpuTimes(): CpuTimesSnapshot[] {
  return os.cpus().map((c) => {
    const t = c.times;
    const total = t.user + t.nice + t.sys + t.idle + t.irq;
    return { idle: t.idle, total };
  });
}

export type TelemetryListener = (
  frame: TelemetryFrame,
  peaks: ReturnType<HistoryStore['getPeaks']>,
  rules: ReturnType<RulesEngine['getState']>,
  alerts: AlertEvent[],
) => void;

export class TelemetryCollector {
  public readonly ps = new PsWorkerClient();
  public readonly nvidia = new NvidiaMonitor();
  public readonly lhm = new LhmPoller();
  public readonly history = new HistoryStore();
  public readonly rules = new RulesEngine();

  private hardware: HardwareInfo;
  private rgbHardware: RgbHardwareStatus = {
    supported: true,
    isAdmin: false,
    wmiAvailable: false,
  };
  private latestFrame: TelemetryFrame | null = null;
  private prevCpuTimes: CpuTimesSnapshot[] = readCpuTimes();
  private prevNetBytes: { rx: number; tx: number; ts: number } | null = null;
  private loopTimer: NodeJS.Timeout | null = null;
  private ticking = false;
  private disposed = false;
  private listeners = new Set<TelemetryListener>();

  constructor(private readonly lanIp: string, private readonly port: number) {
    this.hardware = {
      manufacturer: 'HP',
      model: 'OMEN by HP Gaming Laptop 16-n0xxx',
      motherboard: 'HP 8A41',
      bios: 'F.27',
      cpuName: 'AMD Ryzen 7 6800H with Radeon Graphics',
      cpuCores: 8,
      cpuThreads: os.cpus().length || 16,
      cpuMaxClockMHz: os.cpus()[0]?.speed || 3201,
      gpus: ['AMD Radeon(TM) Graphics', 'NVIDIA GeForce RTX 3050 Ti Laptop GPU'],
      ramSlots: [
        { locator: 'Slot 1', manufacturer: 'Samsung', partNumber: 'M425R1GB4BB0-CQKOL', capacityGB: 8, speedMTs: 4800 },
        { locator: 'Slot 2', manufacturer: 'Samsung', partNumber: 'M425R1GB4BB0-CQKOL', capacityGB: 8, speedMTs: 4800 },
      ],
      storage: [
        { model: 'WD PC SN810 SDCPNRY-512G-1006', sizeGB: 512.1, busType: 'NVMe', health: 'Healthy' },
      ],
      batteryDesignWh: 73.4,
      osCaption: 'Microsoft Windows 11 Home',
      lanIp,
      port,
    };
  }

  public onFrame(listener: TelemetryListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  public getHardware(): HardwareInfo {
    return this.hardware;
  }

  public getRgbHardware(): RgbHardwareStatus {
    return this.rgbHardware;
  }

  public getLatestFrame(): TelemetryFrame | null {
    return this.latestFrame;
  }

  public async start(): Promise<void> {
    this.nvidia.start();
    try {
      const resp = await this.ps.send({ cmd: 'static' }, 15000);
      if (resp?.ok && resp.data) {
        const { isAdmin, omenRgbAvailable, ...hwFields } = resp.data;
        this.hardware = {
          ...this.hardware,
          ...hwFields,
          lanIp: this.lanIp,
          port: this.port,
        };
        this.rgbHardware = {
          supported: true,
          isAdmin: Boolean(isAdmin),
          wmiAvailable: Boolean(omenRgbAvailable),
        };
      }
    } catch (err) {
      console.warn('[telemetry] static hardware probe fallback:', err instanceof Error ? err.message : err);
    }

    // Immediate first tick
    void this.tick();
    this.loopTimer = setInterval(() => {
      void this.tick();
    }, 1000);
  }

  private async tick(): Promise<void> {
    if (this.disposed || this.ticking) return;
    this.ticking = true;

    try {
      const [psResp, lhmSnap] = await Promise.all([
        this.ps.send({ cmd: 'tick' }, 7000).catch(() => null),
        this.lhm.poll(),
      ]);

      const d = psResp?.ok && psResp.data ? psResp.data : null;
      const now = Date.now();

      // Per-thread CPU utilization via Node os.cpus()
      const currentCpu = readCpuTimes();
      const threads: number[] = currentCpu.map((cur, i) => {
        const prev = this.prevCpuTimes[i];
        if (!prev) return 0;
        const totalDelta = cur.total - prev.total;
        const idleDelta = cur.idle - prev.idle;
        if (totalDelta <= 0) return 0;
        return round1(Math.max(0, Math.min(100, ((totalDelta - idleDelta) / totalDelta) * 100)));
      });
      this.prevCpuTimes = currentCpu;

      const cpuTotal = threads.length
        ? round1(threads.reduce((acc, v) => acc + v, 0) / threads.length)
        : 0;
      const curClock = os.cpus()[0]?.speed || this.hardware.cpuMaxClockMHz;
      const cpuPerf = round1((curClock / Math.max(1, this.hardware.cpuMaxClockMHz)) * 100);

      const acpiTemp = typeof d?.acpiTempC === 'number' ? d.acpiTempC : null;
      const cpuTempC =
        lhmSnap.cpuTempC !== null
          ? lhmSnap.cpuTempC
          : acpiTemp !== null
            ? round1(acpiTemp)
            : round1(40 + cpuTotal * 0.42);
      const tempSource: 'acpi' | 'lhm' = lhmSnap.cpuTempC !== null ? 'lhm' : 'acpi';

      // RAM via Node os
      const totalBytes = os.totalmem();
      const freeBytes = os.freemem();
      const totalGB = round1(totalBytes / (1024 ** 3));
      const usedGB = round1((totalBytes - freeBytes) / (1024 ** 3));
      const ramPct = totalGB > 0 ? round1((usedGB / totalGB) * 100) : 0;

      const ramSlots: RamSlotLive[] = this.hardware.ramSlots.map((s, idx) => ({
        label: `Slot ${idx + 1}`,
        manufacturer: s.manufacturer,
        capacityGB: s.capacityGB,
        speedMTs: s.speedMTs,
        tempC: lhmSnap.ramTempsC[idx] ?? null,
      }));

      // GPU via persistent nvidia-smi
      const gpu = this.nvidia.getLatest();

      // Network Mbps delta
      let downMbps = 0;
      let upMbps = 0;
      const rxBytes = typeof d?.rxBytes === 'number' ? d.rxBytes : 0;
      const txBytes = typeof d?.txBytes === 'number' ? d.txBytes : 0;
      if (this.prevNetBytes && rxBytes >= this.prevNetBytes.rx && txBytes >= this.prevNetBytes.tx) {
        const dtSec = Math.max(0.25, (now - this.prevNetBytes.ts) / 1000);
        downMbps = round1(((rxBytes - this.prevNetBytes.rx) * 8) / (dtSec * 1_000_000));
        upMbps = round1(((txBytes - this.prevNetBytes.tx) * 8) / (dtSec * 1_000_000));
      }
      if (d) {
        this.prevNetBytes = { rx: rxBytes, tx: txBytes, ts: now };
      }

      // Fans: LHM real RPMs if online, else transparent thermal-curve estimate
      const fans: FanMetric[] =
        lhmSnap.fanRpms.length > 0
          ? lhmSnap.fanRpms.slice(0, 2).map((f, i) => ({
              name: i === 0 ? `Ventilador CPU (${f.label})` : `Ventilador GPU (${f.label})`,
              rpm: f.rpm,
              pct: round1(Math.max(0, Math.min(100, (f.rpm / 5600) * 100))),
              estimated: false,
            }))
          : (() => {
              const cpuFanPct = estimateFanPct(cpuTempC, cpuTotal);
              const gpuFanPct = estimateFanPct(gpu.tempC || 38, gpu.active ? Math.max(30, gpu.utilPct) : 0);
              return [
                {
                  name: 'Ventilador CPU',
                  rpm: Math.round((cpuFanPct / 100) * 5400),
                  pct: cpuFanPct,
                  estimated: true,
                },
                {
                  name: 'Ventilador GPU',
                  rpm: Math.round((gpuFanPct / 100) * 5400),
                  pct: gpuFanPct,
                  estimated: true,
                },
              ];
            })();

      // Battery + sentinel guard
      const charging = Boolean(d?.charging);
      const discharging = Boolean(d?.discharging);
      const fullChargeWh = typeof d?.fullChargeWh === 'number' && d.fullChargeWh > 10 ? d.fullChargeWh : this.hardware.batteryDesignWh;
      const remainingWh = typeof d?.remainingWh === 'number' ? d.remainingWh : round1((fullChargeWh * (d?.batteryPct ?? 0)) / 100);
      const designWh = Math.max(1, this.hardware.batteryDesignWh);
      const healthPct = round1(Math.max(0, Math.min(100, (fullChargeWh / designWh) * 100)));
      const dischargeW = charging
        ? filterBatteryRateWatts(d?.rawChargeRate)
        : filterBatteryRateWatts(d?.rawDischargeRate);
      const estimatedMinutes =
        dischargeW && dischargeW > 1
          ? Math.round(((charging ? Math.max(0, fullChargeWh - remainingWh) : remainingWh) / dischargeW) * 60)
          : null;

      const status: TelemetryFrame['status'] =
        gpu.tempC >= 84 || cpuTempC >= 90 ? 'hot' : gpu.active || cpuTotal >= 55 ? 'busy' : 'ok';

      const frame: TelemetryFrame = {
        timestamp: now,
        status,
        sensorSource: lhmSnap.online ? 'lhm' : 'standard',
        cpu: {
          totalPct: cpuTotal,
          perfPct: cpuPerf,
          tempC: cpuTempC,
          tempSource,
          watts: lhmSnap.cpuWatts,
          threads,
        },
        gpu,
        ram: {
          usedGB,
          totalGB,
          pct: ramPct,
          slots: ramSlots,
        },
        storage: {
          drive: 'C:',
          usedGB: typeof d?.diskUsedGB === 'number' ? d.diskUsedGB : 0,
          totalGB: typeof d?.diskTotalGB === 'number' ? d.diskTotalGB : 476,
          readMBs: typeof d?.diskReadMBs === 'number' ? d.diskReadMBs : 0,
          writeMBs: typeof d?.diskWriteMBs === 'number' ? d.diskWriteMBs : 0,
          activePct: typeof d?.diskActivePct === 'number' ? d.diskActivePct : 0,
          tempC: lhmSnap.nvmeTempC,
        },
        fans,
        battery: {
          pct: typeof d?.batteryPct === 'number' ? d.batteryPct : 0,
          charging,
          discharging,
          acOnline: Boolean(d?.acOnline),
          remainingWh,
          fullChargeWh,
          designWh,
          healthPct,
          voltageV: typeof d?.voltageV === 'number' ? d.voltageV : 0,
          dischargeW,
          estimatedMinutes,
        },
        network: {
          wifiSsid: typeof d?.wifiSsid === 'string' && d.wifiSsid ? d.wifiSsid : 'Wi-Fi',
          wifiSignalPct: typeof d?.wifiSignalPct === 'number' ? d.wifiSignalPct : 0,
          wifiLinkMbps: typeof d?.wifiLinkMbps === 'number' ? d.wifiLinkMbps : 0,
          downMbps,
          upMbps,
          vpnActive: Boolean(d?.vpnActive),
          vpnName: typeof d?.vpnName === 'string' ? d.vpnName : '',
        },
        system: {
          brightnessPct: typeof d?.brightnessPct === 'number' ? d.brightnessPct : 50,
          volumePct: typeof d?.volumePct === 'number' ? d.volumePct : 0,
          muted: Boolean(d?.muted),
          activeAppTitle: typeof d?.activeAppTitle === 'string' ? d.activeAppTitle : '',
          activeProcessName: typeof d?.activeProcessName === 'string' ? d.activeProcessName : '',
          uptimeSec: Math.round(os.uptime()),
        },
        topProcesses: Array.isArray(d?.topProcesses) ? d.topProcesses : [],
      };

      this.latestFrame = frame;
      this.history.pushFrame(frame);
      const peaks = this.history.getPeaks();
      const triggered = this.rules.evaluate(frame);
      const alerts: AlertEvent[] = [];

      for (const trig of triggered) {
        console.warn(`[rules] triggering ${trig.action}: ${trig.reason}`);
        alerts.push({
          id: `rule-${now}-${trig.action}`,
          kind: 'rule_triggered',
          message: `Regla activada (${trig.action}): ${trig.reason}`,
          timestamp: now,
        });
        void this.ps.send({ cmd: 'power', action: trig.action }).catch(() => {});
      }

      const ruleState = this.rules.getState();
      for (const listener of this.listeners) {
        listener(frame, peaks, ruleState, alerts);
      }
    } finally {
      this.ticking = false;
    }
  }

  public dispose(): void {
    this.disposed = true;
    if (this.loopTimer) {
      clearInterval(this.loopTimer);
      this.loopTimer = null;
    }
    this.nvidia.dispose();
    this.ps.dispose();
  }
}
