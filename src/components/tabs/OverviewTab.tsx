import { Moon, Power, MonitorOff, Wifi, ShieldCheck } from 'lucide-react';
import { selectActiveFrame, useMonitorStore } from '../../store/useMonitorStore';
import { secureApiRequest } from '../../hooks/useTelemetrySocket';
import { Sparkline } from '../Sparkline';
import { fmtMbps, fmtTemp, fmtClock } from '../../utils/format';

export function OverviewTab() {
  const frame = useMonitorStore(selectActiveFrame);
  const history = useMonitorStore((s) => s.history);
  const connected = useMonitorStore((s) => s.connected);
  const replayMode = useMonitorStore((s) => s.replayMode);
  const setConfirmRequest = useMonitorStore((s) => s.setConfirmRequest);
  const setActiveTab = useMonitorStore((s) => s.setActiveTab);
  const showToast = useMonitorStore((s) => s.showToast);

  const runPowerAction = (action: 'screen_off' | 'sleep' | 'shutdown', title: string, desc: string, danger = false) => {
    setConfirmRequest({
      title,
      description: desc,
      confirmLabel: title,
      danger,
      onConfirm: async () => {
        const res = await secureApiRequest('/api/action/power', {
          method: 'POST',
          actionLabel: title,
          body: JSON.stringify({ action }),
        });
        if (res?.ok) showToast(`${title} enviado al equipo.`, 'info');
      },
    });
  };

  if (!frame) {
    return (
      <div className="flex flex-col gap-3 py-10 text-center">
        <p className="font-display text-lg font-semibold text-white">Conectando con OMEN 16…</p>
        <p className="text-xs text-slate-400">Esperando el primer paquete de telemetría en tiempo real.</p>
      </div>
    );
  }

  const headline =
    frame.status === 'hot'
      ? 'Temperatura elevada'
      : frame.gpu.active
        ? 'Modo Gaming activo'
        : 'Todo en orden';

  const statusColor =
    !connected
      ? 'bg-slate-500'
      : replayMode
        ? 'bg-amber-400'
        : frame.status === 'hot'
          ? 'bg-rose-400'
          : frame.gpu.active
            ? 'bg-emerald-400'
            : 'bg-emerald-400';

  const cpuSeries = history.slice(-40).map((s) => s.cpuTempC);
  const gpuSeries = history.slice(-40).map((s) => s.gpuTempC);
  const ramSeries = history.slice(-40).map((s) => s.ramPct);
  const netSeries = history.slice(-40).map((s) => s.downMbps);

  return (
    <div className="flex flex-col gap-4">
      {/* Header status matching liquid-glass aesthetic */}
      <div className="flex flex-col gap-1">
        <h1 className="font-display text-[26px] font-semibold leading-tight tracking-tight text-white">
          {headline}
        </h1>
        <div className="flex items-center justify-between text-xs text-slate-300/90">
          <div className="flex items-center gap-2">
            <span className="relative flex h-2 w-2">
              <span className={`absolute inline-flex h-full w-full animate-ping rounded-full opacity-60 ${statusColor}`} />
              <span className={`relative inline-flex h-2 w-2 rounded-full ${statusColor}`} />
            </span>
            <span>
              {replayMode
                ? `Replay · ${fmtClock(frame.timestamp)}`
                : connected
                  ? 'En directo'
                  : 'Reconectando…'}
            </span>
          </div>
          {frame.system.activeProcessName && (
            <span className="font-mono-tech max-w-[160px] truncate text-[11px] text-slate-400">
              {frame.system.activeProcessName}
            </span>
          )}
        </div>
      </div>

      {/* Quick power pills */}
      <div className="grid grid-cols-3 gap-2">
        <button
          type="button"
          onClick={() => runPowerAction('screen_off', 'Apagar pantalla', 'Apaga el panel del portátil dejando descargas y procesos activos.')}
          className="flex items-center justify-center gap-1.5 rounded-full border border-white/10 bg-white/[0.06] py-2.5 text-xs font-semibold text-slate-100 transition hover:bg-white/[0.12] active:scale-[0.98] cursor-pointer"
        >
          <MonitorOff className="h-3.5 w-3.5" />
          <span>Pantalla</span>
        </button>
        <button
          type="button"
          onClick={() => runPowerAction('sleep', 'Suspender', 'Pone tu HP OMEN 16 en suspensión de bajo consumo.')}
          className="flex items-center justify-center gap-1.5 rounded-full border border-white/10 bg-white/[0.06] py-2.5 text-xs font-semibold text-slate-100 transition hover:bg-white/[0.12] active:scale-[0.98] cursor-pointer"
        >
          <Moon className="h-3.5 w-3.5" />
          <span>Suspender</span>
        </button>
        <button
          type="button"
          onClick={() => runPowerAction('shutdown', 'Apagar', 'El equipo se apagará en 5 segundos (puedes cancelarlo desde Control).', true)}
          className="flex items-center justify-center gap-1.5 rounded-full border border-rose-400/20 bg-rose-500/10 py-2.5 text-xs font-semibold text-rose-200 transition hover:bg-rose-500/20 active:scale-[0.98] cursor-pointer"
        >
          <Power className="h-3.5 w-3.5" />
          <span>Apagar</span>
        </button>
      </div>

      {/* Telemetry rows with live sparklines */}
      <div className="flex flex-col divide-y divide-white/[0.07]">
        <button
          type="button"
          onClick={() => setActiveTab('cpu')}
          className="flex items-center justify-between gap-3 py-3.5 text-left transition hover:bg-white/[0.02] rounded-xl px-1 cursor-pointer"
        >
          <div className="min-w-0">
            <div className="text-[15px] font-semibold text-white">Procesador</div>
            <div className="font-mono-tech text-[11px] text-slate-400 tabular-nums">
              {Math.round(frame.cpu.totalPct)} %
              {frame.cpu.watts !== null ? ` · ${frame.cpu.watts.toFixed(0)} W` : ` · ${frame.cpu.tempSource.toUpperCase()}`}
            </div>
          </div>
          <Sparkline values={cpuSeries} min={30} max={95} />
          <div className="font-display w-[68px] text-right text-[28px] font-normal leading-none text-white tabular-nums">
            {Math.round(frame.cpu.tempC)}
            <span className="ml-0.5 text-xs text-slate-400">°C</span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('gpu')}
          className="flex items-center justify-between gap-3 py-3.5 text-left transition hover:bg-white/[0.02] rounded-xl px-1 cursor-pointer"
        >
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-[15px] font-semibold text-white">
              <span>RTX 3050 Ti</span>
              {frame.gpu.active && (
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" title="dGPU activa" />
              )}
            </div>
            <div className="font-mono-tech text-[11px] text-slate-400 tabular-nums">
              {Math.round(frame.gpu.utilPct)} %
              {frame.gpu.powerW !== null ? ` · ${frame.gpu.powerW.toFixed(0)} W` : ''} · {frame.gpu.active ? 'Activa' : 'Reposo'}
            </div>
          </div>
          <Sparkline values={gpuSeries} min={30} max={90} color={frame.gpu.active ? '#34D399' : 'var(--accent)'} />
          <div className="font-display w-[68px] text-right text-[28px] font-normal leading-none text-white tabular-nums">
            {Math.round(frame.gpu.tempC)}
            <span className="ml-0.5 text-xs text-slate-400">°C</span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('cpu')}
          className="flex items-center justify-between gap-3 py-3.5 text-left transition hover:bg-white/[0.02] rounded-xl px-1 cursor-pointer"
        >
          <div className="min-w-0">
            <div className="text-[15px] font-semibold text-white">Memoria</div>
            <div className="font-mono-tech text-[11px] text-slate-400 tabular-nums">
              {frame.ram.usedGB.toFixed(1)} de {Math.round(frame.ram.totalGB)} GB · 4.800 MT/s
            </div>
          </div>
          <Sparkline values={ramSeries} min={0} max={100} color="#C084FC" />
          <div className="font-display w-[68px] text-right text-[28px] font-normal leading-none text-white tabular-nums">
            {Math.round(frame.ram.pct)}
            <span className="ml-0.5 text-xs text-slate-400">%</span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('thermal')}
          className="flex items-center justify-between gap-3 py-3.5 text-left transition hover:bg-white/[0.02] rounded-xl px-1 cursor-pointer"
        >
          <div className="min-w-0">
            <div className="text-[15px] font-semibold text-white">Ventilación</div>
            <div className="font-mono-tech text-[11px] text-slate-400 tabular-nums">
              {frame.fans[0]?.rpm ?? 0} / {frame.fans[1]?.rpm ?? 0} rpm {frame.fans[0]?.estimated ? '(est.)' : ''}
            </div>
          </div>
          <div className="flex flex-col items-end text-right">
            <span className="font-mono-tech text-[11px] text-slate-300 tabular-nums">
              BAT {frame.battery.pct}% {frame.battery.charging ? '⚡' : ''}
            </span>
            <span className="text-[11px] text-slate-500">
              {frame.battery.remainingWh.toFixed(1)} Wh · {fmtTemp(frame.storage.tempC)}
            </span>
          </div>
          <div className="font-display w-[68px] text-right text-[28px] font-normal leading-none text-white tabular-nums">
            {Math.round(frame.fans[0]?.pct ?? 0)}
            <span className="ml-0.5 text-xs text-slate-400">%</span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('thermal')}
          className="flex items-center justify-between gap-3 py-3.5 text-left transition hover:bg-white/[0.02] rounded-xl px-1 cursor-pointer"
        >
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-[15px] font-semibold text-white">
              <Wifi className="h-3.5 w-3.5 text-sky-400" />
              <span className="truncate">{frame.network.wifiSsid}</span>
              {frame.network.vpnActive && (
                <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-400" aria-label="VPN activa" />
              )}
            </div>
            <div className="font-mono-tech text-[11px] text-slate-400 tabular-nums">
              ↓ {fmtMbps(frame.network.downMbps)} · ↑ {fmtMbps(frame.network.upMbps)}
            </div>
          </div>
          <Sparkline values={netSeries} min={0} color="#38BDF8" />
          <div className="font-display w-[68px] text-right text-[22px] font-normal leading-none text-white tabular-nums">
            {frame.network.wifiSignalPct}
            <span className="ml-0.5 text-xs text-slate-400">%</span>
          </div>
        </button>
      </div>
    </div>
  );
}
