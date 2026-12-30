import { spawn, ChildProcessWithoutNullStreams } from 'child_process';
import readline from 'readline';
import type { GpuMetrics } from '../types';

const FALLBACK_NAME = 'NVIDIA GeForce RTX 3050 Ti Laptop GPU';

export function isDgpuActive(utilPct: number, vramUsedMB: number, powerW: number | null): boolean {
  return utilPct > 3 || vramUsedMB > 80 || (powerW ?? 0) > 18;
}

function round1(v: number): number {
  return Math.round(v * 10) / 10;
}

function parseNullableNum(raw: string | undefined): number | null {
  if (!raw) return null;
  const s = raw.trim();
  if (!s || s.includes('N/A') || s.includes('Not Supported')) return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

export function parseNvidiaLine(line: string, fallbackName = FALLBACK_NAME): GpuMetrics | null {
  const parts = line.trim().split(',').map((s) => s.trim());
  if (parts.length < 9) return null;

  const name = parts[0] || fallbackName;
  const tempC = parseNullableNum(parts[1]) ?? 0;
  const utilPct = parseNullableNum(parts[2]) ?? 0;
  const memUtilPct = parseNullableNum(parts[3]) ?? 0;
  const vramUsedMB = parseNullableNum(parts[4]) ?? 0;
  const vramTotalMB = parseNullableNum(parts[5]) ?? 4096;
  const powerRaw = parseNullableNum(parts[6]);
  const powerW = powerRaw !== null ? round1(powerRaw) : null;
  const coreRaw = parseNullableNum(parts[7]);
  const memRaw = parseNullableNum(parts[8]);

  return {
    name,
    active: isDgpuActive(utilPct, vramUsedMB, powerW),
    tempC,
    utilPct,
    memUtilPct,
    vramUsedMB: round1(vramUsedMB),
    vramTotalMB: round1(vramTotalMB),
    powerW,
    coreClockMHz: coreRaw !== null ? Math.round(coreRaw) : null,
    memClockMHz: memRaw !== null ? Math.round(memRaw) : null,
    source: 'nvidia-smi',
  };
}

export class NvidiaMonitor {
  private child: ChildProcessWithoutNullStreams | null = null;
  private rl: readline.Interface | null = null;
  private latest: GpuMetrics = {
    name: FALLBACK_NAME,
    active: false,
    tempC: 0,
    utilPct: 0,
    memUtilPct: 0,
    vramUsedMB: 0,
    vramTotalMB: 4096,
    powerW: null,
    coreClockMHz: null,
    memClockMHz: null,
    source: 'unavailable',
  };
  private disposed = false;
  private restartTimer: NodeJS.Timeout | null = null;

  public start(): void {
    if (this.disposed || this.child) return;
    const child = spawn(
      'nvidia-smi',
      [
        '--query-gpu=name,temperature.gpu,utilization.gpu,utilization.memory,memory.used,memory.total,power.draw,clocks.current.graphics,clocks.current.memory',
        '--format=csv,noheader,nounits',
        '-l',
        '1',
      ],
      { stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true },
    );

    const rl = readline.createInterface({ input: child.stdout });
    rl.on('line', (line) => {
      const parsed = parseNvidiaLine(line);
      if (parsed) {
        this.latest = parsed;
      }
    });

    child.on('error', () => {
      this.scheduleRestart();
    });

    child.on('exit', () => {
      this.rl?.close();
      this.rl = null;
      this.child = null;
      this.scheduleRestart();
    });

    this.child = child;
    this.rl = rl;
  }

  private scheduleRestart(): void {
    if (this.disposed || this.restartTimer) return;
    this.restartTimer = setTimeout(() => {
      this.restartTimer = null;
      this.start();
    }, 4000);
  }

  public getLatest(): GpuMetrics {
    return this.latest;
  }

  public dispose(): void {
    this.disposed = true;
    if (this.restartTimer) {
      clearTimeout(this.restartTimer);
      this.restartTimer = null;
    }
    try {
      this.rl?.close();
      this.child?.kill();
    } catch {
      // Ignore cleanup errors
    }
    this.child = null;
  }
}
