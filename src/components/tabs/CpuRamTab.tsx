import { Cpu, MemoryStick, CircuitBoard } from 'lucide-react';
import { selectActiveFrame, useMonitorStore } from '../../store/useMonitorStore';
import { fmtTemp, fmtWatts } from '../../utils/format';

export function CpuRamTab() {
  const frame = useMonitorStore(selectActiveFrame);
  const info = useMonitorStore((s) => s.info);
  const peaks = useMonitorStore((s) => s.peaks);
  if (!frame) return null;

  const hw = info?.hardware;

  return (
    <div className="flex flex-col gap-4">
      {/* CPU Hero */}
      <div className="glass-card p-4">
        <div className="flex items-start justify-between">
          <div>
            <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-400">
              <Cpu className="h-3.5 w-3.5 mode-accent-text" />
              <span>Procesador</span>
            </div>
            <h2 className="font-display mt-1 text-lg font-semibold text-white">
              AMD Ryzen 7 6800H
            </h2>
            <p className="font-mono-tech text-[11px] text-slate-400">
              {hw?.cpuCores ?? 8} núcleos · {frame.cpu.threads.length} hilos · Pico {fmtTemp(peaks?.cpuTempMax)}
            </p>
          </div>
          <div className="text-right">
            <div className="font-display text-3xl font-semibold text-white tabular-nums">
              {Math.round(frame.cpu.tempC)}°
            </div>
            <div className="font-mono-tech text-[11px] text-slate-400 tabular-nums">
              {Math.round(frame.cpu.totalPct)}% · {frame.cpu.watts !== null ? fmtWatts(frame.cpu.watts) : frame.cpu.tempSource.toUpperCase()}
            </div>
          </div>
        </div>

        {/* 16-Thread live grid */}
        <div className="mt-4 grid grid-cols-8 gap-1.5">
          {frame.cpu.threads.map((pct, i) => {
            const barColor =
              pct >= 80
                ? 'bg-pink-500'
                : pct >= 50
                  ? 'bg-violet-400'
                  : 'bg-sky-400';
            return (
              <div key={i} className="flex flex-col items-center gap-1">
                <div className="flex h-12 w-full items-end overflow-hidden rounded-md bg-white/[0.06]">
                  <div
                    className={`w-full rounded-t-sm transition-all duration-300 ${barColor}`}
                    style={{ height: `${Math.max(4, pct)}%` }}
                  />
                </div>
                <span className="font-mono-tech text-[9px] text-slate-500 tabular-nums">
                  {i}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* RAM DDR5-4800 */}
      <div className="glass-card p-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-[15px] font-semibold text-white">
            <MemoryStick className="h-4 w-4 text-violet-300" />
            <span>Memoria DDR5</span>
          </div>
          <span className="font-mono-tech text-xs text-slate-300 tabular-nums">
            {frame.ram.usedGB.toFixed(1)} de {Math.round(frame.ram.totalGB)} GB · 4.800 MT/s
          </span>
        </div>

        <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-white/[0.08]">
          <div
            className="h-full rounded-full bg-gradient-to-r from-sky-400 via-violet-400 to-pink-400 transition-all duration-500"
            style={{ width: `${Math.min(100, frame.ram.pct)}%` }}
          />
        </div>

        {/* 2 Visual Samsung SO-DIMM modules */}
        <div className="mt-3 grid grid-cols-2 gap-2.5">
          {(frame.ram.slots.length > 0
            ? frame.ram.slots
            : [
                { label: 'Slot 1', manufacturer: 'Samsung', capacityGB: 8, speedMTs: 4800, tempC: null },
                { label: 'Slot 2', manufacturer: 'Samsung', capacityGB: 8, speedMTs: 4800, tempC: null },
              ]
          ).map((slot, i) => (
            <div
              key={i}
              className="relative overflow-hidden rounded-xl border border-white/10 bg-[#0A0D16]/70 p-3"
            >
              <div className="flex items-end justify-between">
                <div>
                  <div className="text-xs font-semibold text-white">{slot.label}</div>
                  <div className="text-[11px] text-slate-400">
                    {slot.manufacturer} · {slot.capacityGB} GB
                  </div>
                </div>
                <span className="font-mono-tech text-xs font-medium text-violet-200 tabular-nums">
                  {slot.tempC !== null ? `${Math.round(slot.tempC)}°C` : `${slot.speedMTs}`}
                </span>
              </div>
              <div
                className="mt-2.5 h-1.5 rounded-full bg-gradient-to-r from-sky-400/70 to-pink-400/70"
                style={{ width: `${Math.max(18, frame.ram.pct)}%` }}
              />
            </div>
          ))}
        </div>
      </div>

      {/* Motherboard HP 8A41 */}
      <div className="glass-card p-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-[15px] font-semibold text-white">
            <CircuitBoard className="h-4 w-4 text-sky-400" />
            <span>Placa base</span>
          </div>
          <span className="font-mono-tech text-xs text-slate-400">
            {hw?.motherboard ?? 'HP 8A41'}
          </span>
        </div>
        <div className="mt-3 flex flex-col divide-y divide-white/[0.06] text-xs">
          <div className="flex items-center justify-between py-2">
            <span className="text-slate-400">Modelo</span>
            <span className="font-medium text-slate-100">{hw?.model ?? 'OMEN 16-n0xxx'}</span>
          </div>
          <div className="flex items-center justify-between py-2">
            <span className="text-slate-400">Versión BIOS</span>
            <span className="font-mono-tech text-slate-100">{hw?.bios ?? 'F.27'}</span>
          </div>
          <div className="flex items-center justify-between py-2">
            <span className="text-slate-400">Fuente térmica CPU</span>
            <span className="font-mono-tech text-sky-300">
              {frame.cpu.tempSource === 'lhm' ? 'LibreHardwareMonitor (Exacta)' : 'Zona ACPI (\\_TZ.THRM)'}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
