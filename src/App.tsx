import { OmenScene } from './scene/OmenScene';
import { useTelemetrySocket } from './hooks/useTelemetrySocket';
import { useMonitorStore, type VisualMode } from './store/useMonitorStore';

const MODES: Array<{ id: VisualMode; label: string }> = [
  { id: 'luces', label: 'Luces' },
  { id: 'calor', label: 'Calor' },
  { id: 'rayosx', label: 'Rayos X' },
  { id: 'explosion', label: 'Explosión' },
];

export default function App() {
  useTelemetrySocket();
  const visualMode = useMonitorStore((s) => s.visualMode);
  const setVisualMode = useMonitorStore((s) => s.setVisualMode);

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#06070B]">
      <OmenScene />
      <div className="pointer-events-none fixed inset-x-0 top-4 z-20 flex justify-center px-4">
        <div className="liquid-glass-pill pointer-events-auto flex items-center gap-1 rounded-full p-1">
          {MODES.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setVisualMode(m.id)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                visualMode === m.id ? 'mode-active-btn' : 'text-slate-300 hover:text-white'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
