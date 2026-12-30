import { Zap, Gauge, HardDrive, Activity } from 'lucide-react';
import { selectActiveFrame, useMonitorStore } from '../../store/useMonitorStore';
import { Sparkline } from '../Sparkline';
import { fmtTemp, fmtWatts } from '../../utils/format';

export function GpuTab() {
  const frame = useMonitorStore(selectActiveFrame);
  const history = useMonitorStore((s) => s.history);
  const peaks = useMonitorStore((s) => s.peaks);
  if (!frame) return null;

  const gpu = frame.gpu;
  const vramPct = gpu.vramTotalMB > 0 ? (gpu.vramUsedMB / gpu.vramTotalMB) * 100 : 0;
  const tempSeries = history.slice(-45).map((s) => s.gpuTempC);
  const wattSeries = history.slice(-45).map((s) => s.gpuWatts);

  return (
    <div className="flex flex-col gap-4">
      <div className="glass-card p-4">
        <div className="flex items-start justify-between">
          <div>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                gpu.active
                  ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-200'
                  : 'border-white/15 bg-white/5 text-slate-300'
              }`}
            >
              <span className={`h-1.5 w-1.5 rounded-full ${gpu.active ? 'bg-emerald-400 animate-pulse' : 'bg-slate-400'}`} />
              {gpu.active ? 'dGPU Activa (Gaming / 3D)' : 'Reposo (Radeon iGPU en uso)'}
            </span>
            <h2 className="font-display mt-2 text-lg font-semibold text-white">
              NVIDIA RTX 3050 Ti
            </h2>
            <p className="font-mono-tech text-[11px] text-slate-400">
              Laptop GPU · {Math.round(gpu.vramTotalMB / 1024)} GB GDDR6
            </p>
          </div>
          <div className="text-right">
            <div className="font-display text-3xl font-semibold text-white tabular-nums">
              {Math.round(gpu.tempC)}°
            </div>
            <div className="font-mono-tech text-[11px] text-slate-400">
              Pico {fmtTemp(peaks?.gpuTempMax)}
            </div>
          </div>
        </div>

        <div className="mt-4 flex items-center justify-between gap-4 rounded-xl bg-white/[0.03] px-3 py-2.5">
          <div>
            <div className="text-[11px] text-slate-400">Temperatura</div>
            <div className="font-mono-tech text-sm font-semibold text-white tabular-nums">
              {Math.round(gpu.utilPct)}% carga GPU
            </div>
          </div>
          <Sparkline values={tempSeries} width={150} height={36} min={30} max={90} color="#EC4899" />
        </div>
      </div>

      {/* Stat tiles */}
      <div className="grid grid-cols-2 gap-2.5">
        <div className="glass-card p-3.5">
          <div className="flex items-center gap-1.5 text-xs text-slate-400">
            <Zap className="h-3.5 w-3.5 text-amber-300" />
            <span>Consumo</span>
          </div>
          <div className="font-display mt-1 text-2xl font-semibold text-white tabular-nums">
            {fmtWatts(gpu.powerW)}
          </div>
          <div className="mt-2">
            <Sparkline values={wattSeries} width={140} height={24} min={0} max={95} color="#F59E0B" />
          </div>
          <div className="font-mono-tech mt-1 text-[10px] text-slate-500 tabular-nums">
            Pico sesión: {fmtWatts(peaks?.gpuPowerMax)}
          </div>
        </div>

        <div className="glass-card p-3.5">
          <div className="flex items-center gap-1.5 text-xs text-slate-400">
            <Gauge className="h-3.5 w-3.5 text-sky-400" />
            <span>Relojes</span>
          </div>
          <div className="font-display mt-1 text-2xl font-semibold text-white tabular-nums">
            {gpu.coreClockMHz ?? '—'}
            <span className="ml-1 text-xs font-normal text-slate-400">MHz</span>
          </div>
          <div className="font-mono-tech mt-2 text-[11px] text-slate-400 tabular-nums">
            VRAM Clock: {gpu.memClockMHz ?? '—'} MHz
          </div>
          <div className="font-mono-tech mt-1 text-[10px] text-slate-500">
            Origen: {gpu.source}
          </div>
        </div>
      </div>

      {/* VRAM Gauge */}
      <div className="glass-card p-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-[15px] font-semibold text-white">
            <HardDrive className="h-4 w-4 text-emerald-400" />
            <span>Memoria VRAM</span>
          </div>
          <span className="font-mono-tech text-xs text-slate-200 tabular-nums">
            {Math.round(gpu.vramUsedMB)} / {Math.round(gpu.vramTotalMB)} MiB
          </span>
        </div>
        <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-white/[0.08]">
          <div
            className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-cyan-400 transition-all duration-300"
            style={{ width: `${Math.min(100, vramPct)}%` }}
          />
        </div>
        <div className="mt-2 flex items-center justify-between text-[11px] text-slate-400">
          <span>Uso controlador memoria: {Math.round(gpu.memUtilPct)}%</span>
          <span className="flex items-center gap-1">
            <Activity className="h-3 w-3 text-emerald-400" />
            {Math.round(vramPct)}% asignada
          </span>
        </div>
      </div>
    </div>
  );
}
