import {
  RotateCcw,
  QrCode,
  Monitor,
  History,
  Compass,
  Layers,
  Flame,
  Sparkles,
  Wind,
} from 'lucide-react';
import { useMonitorStore, type VisualMode } from '../store/useMonitorStore';

const MODE_ITEMS: Array<{ id: VisualMode; label: string; icon: typeof Sparkles }> = [
  { id: 'luces', label: 'Luces', icon: Sparkles },
  { id: 'calor', label: 'Calor', icon: Flame },
  { id: 'rayosx', label: 'Rayos X', icon: Wind },
  { id: 'explosion', label: 'Explosión', icon: Layers },
];

export function TopModeBar() {
  const visualMode = useMonitorStore((s) => s.visualMode);
  const setVisualMode = useMonitorStore((s) => s.setVisualMode);
  const explodeAmount = useMonitorStore((s) => s.explodeAmount);
  const setExplodeAmount = useMonitorStore((s) => s.setExplodeAmount);
  const resetCamera = useMonitorStore((s) => s.resetCamera);
  const setQrModalOpen = useMonitorStore((s) => s.setQrModalOpen);
  const replayOpen = useMonitorStore((s) => s.replayOpen);
  const setReplayOpen = useMonitorStore((s) => s.setReplayOpen);
  const screenPreviewEnabled = useMonitorStore((s) => s.screenPreviewEnabled);
  const setScreenPreviewEnabled = useMonitorStore((s) => s.setScreenPreviewEnabled);
  const setScreenLightboxOpen = useMonitorStore((s) => s.setScreenLightboxOpen);
  const gyroEnabled = useMonitorStore((s) => s.gyroEnabled);
  const setGyroEnabled = useMonitorStore((s) => s.setGyroEnabled);
  const setLhmGuideOpen = useMonitorStore((s) => s.setLhmGuideOpen);
  const sensorSource = useMonitorStore((s) => s.liveFrame?.sensorSource ?? 'standard');

  const hasGyro = typeof window !== 'undefined' && 'DeviceOrientationEvent' in window && window.matchMedia('(pointer: coarse)').matches;

  const handleGyroToggle = async () => {
    if (gyroEnabled) {
      setGyroEnabled(false);
      return;
    }
    const devOri = window.DeviceOrientationEvent as unknown as {
      requestPermission?: () => Promise<'granted' | 'denied'>;
    };
    if (typeof devOri?.requestPermission === 'function') {
      try {
        const res = await devOri.requestPermission();
        if (res === 'granted') setGyroEnabled(true);
      } catch {}
    } else {
      setGyroEnabled(true);
    }
  };

  return (
    <div className="pointer-events-none fixed left-0 right-0 top-0 z-30 safe-top px-3 md:right-[436px]">
      <div className="flex flex-col items-center gap-2.5">
        {/* Main centered liquid-glass mode pill */}
        <div className="flex w-full max-w-full items-center justify-between gap-2 md:justify-center">
          <div className="liquid-glass-pill pointer-events-auto flex items-center gap-0.5 overflow-x-auto rounded-full p-1 no-scrollbar">
            {MODE_ITEMS.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => setVisualMode(id)}
                className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
                  visualMode === id
                    ? 'mode-active-btn'
                    : 'text-slate-300/90 hover:text-white hover:bg-white/5'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{label}</span>
              </button>
            ))}
            <div className="mx-0.5 h-5 w-px bg-white/15" />
            <button
              type="button"
              onClick={resetCamera}
              title="Reiniciar vista 3D"
              aria-label="Reiniciar vista 3D"
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-slate-300 transition hover:bg-white/10 hover:text-white cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Utility row: sensor badge + Replay + Live Screen + QR + Gyro */}
        <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-1.5">
          <button
            type="button"
            onClick={() => setLhmGuideOpen(true)}
            className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium backdrop-blur-md transition cursor-pointer ${
              sensorSource === 'lhm'
                ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-200'
                : 'border-white/12 bg-[#0A0D16]/70 text-slate-300 hover:border-white/25 hover:text-white'
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                sensorSource === 'lhm' ? 'bg-emerald-400' : 'bg-sky-400'
              }`}
            />
            {sensorSource === 'lhm' ? 'LHM Pro' : 'Sensores Estándar'}
          </button>

          <button
            type="button"
            onClick={() => setReplayOpen(!replayOpen)}
            className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium backdrop-blur-md transition cursor-pointer ${
              replayOpen
                ? 'border-amber-400/50 bg-amber-500/20 text-amber-200'
                : 'border-white/12 bg-[#0A0D16]/70 text-slate-300 hover:text-white'
            }`}
          >
            <History className="h-3 w-3" />
            <span>Replay</span>
          </button>

          <button
            type="button"
            onClick={() => {
              if (!screenPreviewEnabled) {
                setScreenPreviewEnabled(true);
              } else {
                setScreenLightboxOpen(true);
              }
            }}
            className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium backdrop-blur-md transition cursor-pointer ${
              screenPreviewEnabled
                ? 'border-cyan-400/50 bg-cyan-500/20 text-cyan-100'
                : 'border-white/12 bg-[#0A0D16]/70 text-slate-300 hover:text-white'
            }`}
          >
            <Monitor className="h-3 w-3" />
            <span>{screenPreviewEnabled ? 'Ampliar' : 'Pantalla'}</span>
          </button>

          <button
            type="button"
            onClick={() => setQrModalOpen(true)}
            className="flex items-center gap-1.5 rounded-full border border-white/12 bg-[#0A0D16]/70 px-2.5 py-1 text-[11px] font-medium text-slate-300 backdrop-blur-md transition hover:border-white/25 hover:text-white cursor-pointer"
          >
            <QrCode className="h-3 w-3" />
            <span>Móvil</span>
          </button>

          {hasGyro && (
            <button
              type="button"
              onClick={handleGyroToggle}
              className={`flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-medium backdrop-blur-md transition cursor-pointer ${
                gyroEnabled
                  ? 'border-violet-400/50 bg-violet-500/20 text-violet-100'
                  : 'border-white/12 bg-[#0A0D16]/70 text-slate-300'
              }`}
            >
              <Compass className="h-3 w-3" />
              <span>Giro</span>
            </button>
          )}
        </div>

        {/* Inline FLIR thermal legend in Calor mode */}
        {visualMode === 'calor' && (
          <div className="liquid-glass pointer-events-auto flex items-center gap-2.5 rounded-full px-3 py-1.5">
            <span className="font-mono-tech text-[10px] text-indigo-300 tabular-nums">20°C</span>
            <div className="flir-gradient h-2 w-28 rounded-full" />
            <span className="font-mono-tech text-[10px] text-amber-200 tabular-nums">92°C+</span>
          </div>
        )}

        {/* Inline Explode depth slider in Explosión mode */}
        {visualMode === 'explosion' && (
          <div className="liquid-glass pointer-events-auto flex items-center gap-3 rounded-full px-3.5 py-1.5">
            <span className="text-[11px] font-medium text-amber-200">Capas</span>
            <input
              type="range"
              min={0}
              max={100}
              value={Math.round(explodeAmount * 100)}
              onChange={(e) => setExplodeAmount(Number(e.target.value) / 100)}
              className="omen-slider w-28"
            />
            <span className="font-mono-tech w-8 text-right text-[11px] text-slate-200 tabular-nums">
              {Math.round(explodeAmount * 100)}%
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
