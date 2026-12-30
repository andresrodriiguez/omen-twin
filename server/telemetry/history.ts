import type { HistorySample, SessionPeaks, TelemetryFrame } from '../types';

export const MAX_HISTORY_SAMPLES = 3600; // 60 minutes @ 1 Hz

function createEmptyPeaks(): SessionPeaks {
  return {
    startedAt: Date.now(),
    cpuTempMax: 0,
    gpuTempMax: 0,
    cpuLoadMax: 0,
    gpuPowerMax: 0,
    ramPctMax: 0,
    downMbpsMax: 0,
  };
}

export class HistoryStore {
  private buffer: HistorySample[] = [];
  private peaks: SessionPeaks = createEmptyPeaks();

  public pushFrame(frame: TelemetryFrame): void {
    const fanLeftPct = frame.fans[0]?.pct ?? 0;
    const fanRightPct = frame.fans[1]?.pct ?? fanLeftPct;
    const gpuWatts = frame.gpu.powerW ?? 0;

    this.buffer.push({
      timestamp: frame.timestamp,
      cpuPct: frame.cpu.totalPct,
      cpuTempC: frame.cpu.tempC,
      gpuTempC: frame.gpu.tempC,
      gpuPct: frame.gpu.utilPct,
      gpuWatts,
      ramPct: frame.ram.pct,
      fanLeftPct,
      fanRightPct,
      batteryPct: frame.battery.pct,
      downMbps: frame.network.downMbps,
      upMbps: frame.network.upMbps,
      activeApp: frame.system.activeProcessName,
    });

    if (this.buffer.length > MAX_HISTORY_SAMPLES) {
      this.buffer.splice(0, this.buffer.length - MAX_HISTORY_SAMPLES);
    }

    if (frame.cpu.tempC > this.peaks.cpuTempMax) this.peaks.cpuTempMax = frame.cpu.tempC;
    if (frame.gpu.tempC > this.peaks.gpuTempMax) this.peaks.gpuTempMax = frame.gpu.tempC;
    if (frame.cpu.totalPct > this.peaks.cpuLoadMax) this.peaks.cpuLoadMax = frame.cpu.totalPct;
    if (gpuWatts > this.peaks.gpuPowerMax) this.peaks.gpuPowerMax = gpuWatts;
    if (frame.ram.pct > this.peaks.ramPctMax) this.peaks.ramPctMax = frame.ram.pct;
    if (frame.network.downMbps > this.peaks.downMbpsMax) {
      this.peaks.downMbpsMax = frame.network.downMbps;
    }
  }

  public getSamples(): HistorySample[] {
    return this.buffer.slice();
  }

  public getPeaks(): SessionPeaks {
    return { ...this.peaks };
  }

  public resetPeaks(): SessionPeaks {
    this.peaks = createEmptyPeaks();
    return this.getPeaks();
  }
}
