import { Play, Pause, Radio, X } from 'lucide-react';
import { useMonitorStore } from '../store/useMonitorStore';
import { fmtClock } from '../utils/format';

const SPEEDS: Array<1 | 5 | 15> = [1, 5, 15];

export function ReplayBar() {
  const replayOpen = useMonitorStore((s) => s.replayOpen);
  const setReplayOpen = useMonitorStore((s) => s.setReplayOpen);
  const replayMode = useMonitorStore((s) => s.replayMode);
  const replayIndex = useMonitorStore((s) => s.replayIndex);
  const setReplayIndex = useMonitorStore((s) => s.setReplayIndex);
  const replayPlaying = useMonitorStore((s) => s.replayPlaying);
  const setReplayPlaying = useMonitorStore((s) => s.setReplayPlaying);
  const replaySpeed = useMonitorStore((s) => s.replaySpeed);
  const setReplaySpeed = useMonitorStore((s) => s.setReplaySpeed);
  const exitReplay = useMonitorStore((s) => s.exitReplay);
  const history = useMonitorStore((s) => s.history);

  if (!replayOpen) return null;

  const maxIdx = Math.max(0, history.length - 1);
  const safeIdx = Math.min(replayIndex, maxIdx);
  const curSample = history[safeIdx];
  const minsRecorded = Math.max(1, Math.round(history.length / 60));

  return (
    <div className="pointer-events-none fixed inset-x-0 top-[118px] z-30 flex justify-center px-3 md:right-[436px]">
      <div className="liquid-glass pointer-events-auto flex w-full max-w-[520px] flex-col gap-2 rounded-2xl p-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-white">Replay térmico</span>
            <span className="font-mono-tech text-[10px] text-slate-400">
              {curSample ? fmtClock(curSample.timestamp) : '—'} · últimos {minsRecorded} min
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            {replayMode && (
              <button
                type="button"
                onClick={exitReplay}
                className="flex items-center gap-1 rounded-full bg-emerald-500/20 px-2.5 py-1 text-[10px] font-semibold text-emerald-200 border border-emerald-400/35 hover:bg-emerald-500/30 cursor-pointer"
              >
                <Radio className="h-3 w-3 animate-pulse" />
                Volver en directo
              </button>
            )}
            <button
              type="button"
              onClick={() => setReplayOpen(false)}
              className="rounded-full p-1 text-slate-400 hover:bg-white/10 hover:text-white cursor-pointer"
              aria-label="Cerrar replay"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            disabled={history.length < 2}
            onClick={() => {
              if (!replayMode) setReplayIndex(0);
              setReplayPlaying(!replayPlaying);
            }}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/10 text-white transition hover:bg-white/20 disabled:opacity-40 cursor-pointer"
            aria-label={replayPlaying ? 'Pausar replay' : 'Reproducir replay'}
          >
            {replayPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5 ml-0.5" />}
          </button>

          <input
            type="range"
            min={0}
            max={maxIdx}
            value={safeIdx}
            disabled={history.length < 2}
            onChange={(e) => setReplayIndex(Number(e.target.value))}
            className="omen-slider flex-1"
          />

          <div className="flex items-center gap-0.5 rounded-full bg-white/[0.06] p-0.5">
            {SPEEDS.map((sp) => (
              <button
                key={sp}
                type="button"
                onClick={() => setReplaySpeed(sp)}
                className={`rounded-full px-2 py-0.5 font-mono-tech text-[10px] font-semibold transition cursor-pointer ${
                  replaySpeed === sp ? 'bg-white text-[#06070B]' : 'text-slate-400 hover:text-white'
                }`}
              >
                {sp}x
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
