import { SlidersHorizontal } from 'lucide-react';
import { selectActiveFrame, useMonitorStore } from '../../store/useMonitorStore';

export function ControlsTab() {
  const frame = useMonitorStore(selectActiveFrame);
  return (
    <div className="glass-card p-4 text-slate-200">
      <div className="flex items-center gap-2 text-[15px] font-semibold text-white">
        <SlidersHorizontal className="h-4 w-4 mode-accent-text" />
        <span>Control remoto</span>
      </div>
      <p className="mt-2 text-xs text-slate-400">
        Brillo actual: {frame?.system.brightnessPct ?? 50}% · Volumen: {frame?.system.volumePct ?? 0}%
      </p>
    </div>
  );
}
