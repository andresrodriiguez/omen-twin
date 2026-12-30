import { useEffect, useRef, useState } from 'react';
import {
  Sun,
  Volume2,
  VolumeX,
  MonitorOff,
  Lock,
  Moon,
  RotateCw,
  Power,
  XCircle,
  Timer,
  Download,
  Palette,
  BellRing,
  Trash2,
  RotateCcw,
} from 'lucide-react';
import {
  selectActiveFrame,
  useMonitorStore,
  type RgbPreset,
} from '../../store/useMonitorStore';
import { secureApiRequest, triggerAlertNotification } from '../../hooks/useTelemetrySocket';
import { fmtCountdown } from '../../utils/format';
import type { PowerRuleAction } from '../../types/telemetry';

const RGB_PRESETS: Array<{ id: RgbPreset; label: string; grad: string; zones: [string, string, string, string] }> = [
  { id: 'spectrum', label: 'Spectrum', grad: 'from-sky-400 via-violet-400 to-pink-400', zones: ['#38BDF8', '#818CF8', '#C084FC', '#EC4899'] },
  { id: 'cyber', label: 'Cyber Ice', grad: 'from-cyan-400 to-blue-500', zones: ['#06B6D4', '#22D3EE', '#3B82F6', '#60A5FA'] },
  { id: 'crimson', label: 'Crimson', grad: 'from-rose-500 to-orange-400', zones: ['#EF4444', '#F43F5E', '#EC4899', '#F97316'] },
  { id: 'thermal', label: 'Térmico', grad: 'from-violet-500 via-pink-500 to-amber-400', zones: ['#7E22CE', '#EC4899', '#F97316', '#FEF08A'] },
];

export function ControlsTab() {
  const frame = useMonitorStore(selectActiveFrame);
  const info = useMonitorStore((s) => s.info);
  const rules = useMonitorStore((s) => s.rules);
  const setRules = useMonitorStore((s) => s.setRules);
  const rgbPreset = useMonitorStore((s) => s.rgbPreset);
  const setRgbPreset = useMonitorStore((s) => s.setRgbPreset);
  const customRgbZones = useMonitorStore((s) => s.customRgbZones);
  const setCustomRgbZones = useMonitorStore((s) => s.setCustomRgbZones);
  const alertConfig = useMonitorStore((s) => s.alertConfig);
  const updateAlertConfig = useMonitorStore((s) => s.updateAlertConfig);
  const setConfirmRequest = useMonitorStore((s) => s.setConfirmRequest);
  const setPeaks = useMonitorStore((s) => s.setPeaks);
  const showToast = useMonitorStore((s) => s.showToast);

  const rgbHwReady = Boolean(info?.rgbHardware?.wmiAvailable);

  const syncHardwareRgb = async (zones: [string, string, string, string], label: string, notifyAdminHint = false) => {
    const res = await secureApiRequest('/api/action/keyboard-rgb', {
      method: 'POST',
      actionLabel: label,
      body: JSON.stringify({ zones }),
    });
    if (!res) return;
    const data = await res.json().catch(() => ({}));
    if (data.appliedToHardware) {
      showToast(`${label} aplicado al teclado de tu laptop.`, 'info');
    } else if (data.requiresAdmin && notifyAdminHint) {
      showToast('Solo 3D: abre Iniciar-OmenTwin-Admin.bat para sincronizar el teclado físico.', 'warn');
    } else if (data.error) {
      showToast(data.error, 'error');
    }
  };

  const [brightness, setBrightness] = useState(frame?.system.brightnessPct ?? 50);
  const [volume, setVolume] = useState(frame?.system.volumePct ?? 50);
  const [procSort, setProcSort] = useState<'cpu' | 'ram'>('cpu');
  const [timerMin, setTimerMin] = useState(30);
  const [timerAction, setTimerAction] = useState<PowerRuleAction>('sleep');
  const [idleNet, setIdleNet] = useState(1.0);
  const [idleCpu, setIdleCpu] = useState(12);
  const [idleDur, setIdleDur] = useState(3);
  const [idleAction, setIdleAction] = useState<PowerRuleAction>('sleep');

  const draggingBri = useRef(false);
  const draggingVol = useRef(false);

  useEffect(() => {
    if (frame && !draggingBri.current) setBrightness(frame.system.brightnessPct);
    if (frame && !draggingVol.current) setVolume(frame.system.volumePct);
  }, [frame?.system.brightnessPct, frame?.system.volumePct]);

  const commitBrightness = async (val: number) => {
    draggingBri.current = false;
    const res = await secureApiRequest('/api/action/brightness', {
      method: 'POST',
      actionLabel: `Brillo al ${val}%`,
      body: JSON.stringify({ value: val }),
    });
    if (res?.ok) showToast(`Brillo ajustado al ${val}%.`);
  };

  const commitVolume = async (val: number) => {
    draggingVol.current = false;
    const res = await secureApiRequest('/api/action/volume', {
      method: 'POST',
      actionLabel: `Volumen al ${val}%`,
      body: JSON.stringify({ value: val }),
    });
    if (res?.ok) showToast(`Volumen al ${val}%.`);
  };

  const toggleMute = async () => {
    const nextMuted = !(frame?.system.muted ?? false);
    await secureApiRequest('/api/action/mute', {
      method: 'POST',
      actionLabel: nextMuted ? 'Silenciar audio' : 'Activar audio',
      body: JSON.stringify({ muted: nextMuted }),
    });
  };

  const sendPower = (
    action: 'screen_off' | 'lock' | 'sleep' | 'restart' | 'shutdown' | 'cancel_shutdown',
    title: string,
    description: string,
    danger = false,
  ) => {
    const execute = async () => {
      const res = await secureApiRequest('/api/action/power', {
        method: 'POST',
        actionLabel: title,
        body: JSON.stringify({ action }),
      });
      if (res?.ok) showToast(`${title} enviado.`);
    };
    if (action === 'cancel_shutdown') {
      void execute();
      return;
    }
    setConfirmRequest({ title, description, confirmLabel: title, danger, onConfirm: execute });
  };

  const applyRule = async (body: Record<string, unknown>, label: string) => {
    const res = await secureApiRequest('/api/rules', {
      method: 'POST',
      actionLabel: label,
      body: JSON.stringify(body),
    });
    if (res?.ok) {
      const data = await res.json();
      setRules(data.rules);
      showToast(`${label} actualizado.`);
    }
  };

  const killProc = (pid: number, name: string) => {
    setConfirmRequest({
      title: `Cerrar ${name}`,
      description: `Se finalizará forzadamente el proceso "${name}" (PID ${pid}). Los cambios no guardados en esa app se perderán.`,
      confirmLabel: 'Cerrar proceso',
      danger: true,
      onConfirm: async () => {
        const res = await secureApiRequest('/api/action/kill', {
          method: 'POST',
          actionLabel: `Cerrar ${name}`,
          body: JSON.stringify({ pid }),
        });
        if (res?.ok) showToast(`${name} cerrado.`);
        else if (res) {
          const data = await res.json().catch(() => ({}));
          showToast(data.error || 'No se pudo cerrar el proceso.', 'error');
        }
      },
    });
  };

  const sortedProcs = [...(frame?.topProcesses ?? [])].sort((a, b) =>
    procSort === 'cpu' ? b.cpuPct - a.cpuPct || b.ramMB - a.ramMB : b.ramMB - a.ramMB,
  );

  const testNotification = async () => {
    if (typeof Notification !== 'undefined' && Notification.permission === 'default') {
      try {
        await Notification.requestPermission();
      } catch {}
    }
    triggerAlertNotification('test', 'Prueba de alerta y vibración de OMEN Twin');
  };

  const resetSessionPeaks = async () => {
    const resp = await fetch('/api/history/reset-peaks', { method: 'POST' });
    if (resp.ok) {
      const data = await resp.json();
      setPeaks(data.peaks);
      showToast('Picos de sesión reiniciados.');
    }
  };

  return (
    <div className="flex flex-col gap-4">
      {/* Brightness & Volume */}
      <div className="glass-card p-4 space-y-4">
        <h2 className="font-display text-[15px] font-semibold text-white">Pantalla y audio</h2>

        <div>
          <div className="mb-1.5 flex items-center justify-between text-xs">
            <span className="flex items-center gap-1.5 text-slate-300">
              <Sun className="h-3.5 w-3.5 text-amber-300" />
              Brillo
            </span>
            <span className="font-mono-tech text-slate-200 tabular-nums">{brightness}%</span>
          </div>
          <input
            type="range"
            min={0}
            max={100}
            value={brightness}
            onPointerDown={() => {
              draggingBri.current = true;
            }}
            onChange={(e) => setBrightness(Number(e.target.value))}
            onPointerUp={(e) => void commitBrightness(Number((e.target as HTMLInputElement).value))}
            onTouchEnd={() => void commitBrightness(brightness)}
            className="omen-slider w-full"
          />
        </div>

        <div>
          <div className="mb-1.5 flex items-center justify-between text-xs">
            <span className="flex items-center gap-1.5 text-slate-300">
              {frame?.system.muted ? (
                <VolumeX className="h-3.5 w-3.5 text-rose-400" />
              ) : (
                <Volume2 className="h-3.5 w-3.5 text-sky-400" />
              )}
              Volumen
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={toggleMute}
                className={`rounded-full px-2 py-0.5 text-[10px] font-semibold transition cursor-pointer ${
                  frame?.system.muted
                    ? 'bg-rose-500/25 text-rose-200'
                    : 'bg-white/[0.08] text-slate-300 hover:bg-white/15'
                }`}
              >
                {frame?.system.muted ? 'Silenciado' : 'Mute'}
              </button>
              <span className="font-mono-tech text-slate-200 tabular-nums">{volume}%</span>
            </div>
          </div>
          <input
            type="range"
            min={0}
            max={100}
            value={volume}
            onPointerDown={() => {
              draggingVol.current = true;
            }}
            onChange={(e) => setVolume(Number(e.target.value))}
            onPointerUp={(e) => void commitVolume(Number((e.target as HTMLInputElement).value))}
            onTouchEnd={() => void commitVolume(volume)}
            className="omen-slider w-full"
          />
        </div>
      </div>

      {/* Power Actions */}
      <div className="glass-card p-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-[15px] font-semibold text-white">Energía</h2>
          <button
            type="button"
            onClick={() => sendPower('cancel_shutdown', 'Cancelar apagado', '')}
            className="flex items-center gap-1 rounded-full bg-white/[0.06] px-2.5 py-1 text-[10px] font-semibold text-slate-300 hover:bg-white/15 cursor-pointer"
          >
            <XCircle className="h-3 w-3" />
            Cancelar apagado
          </button>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => sendPower('screen_off', 'Apagar pantalla', 'Apaga solo el monitor; las tareas siguen corriendo.')}
            className="flex items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.05] py-2.5 text-xs font-semibold text-slate-100 hover:bg-white/10 cursor-pointer"
          >
            <MonitorOff className="h-3.5 w-3.5" />
            Apagar pantalla
          </button>
          <button
            type="button"
            onClick={() => sendPower('lock', 'Bloquear PC', 'Bloquea la sesión de Windows inmediatamente.')}
            className="flex items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.05] py-2.5 text-xs font-semibold text-slate-100 hover:bg-white/10 cursor-pointer"
          >
            <Lock className="h-3.5 w-3.5" />
            Bloquear
          </button>
          <button
            type="button"
            onClick={() => sendPower('sleep', 'Suspender', 'Suspende tu HP OMEN 16.')}
            className="flex items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.05] py-2.5 text-xs font-semibold text-slate-100 hover:bg-white/10 cursor-pointer"
          >
            <Moon className="h-3.5 w-3.5" />
            Suspender
          </button>
          <button
            type="button"
            onClick={() => sendPower('restart', 'Reiniciar', 'Reiniciará Windows en 5 segundos.', true)}
            className="flex items-center justify-center gap-1.5 rounded-xl border border-amber-400/20 bg-amber-500/10 py-2.5 text-xs font-semibold text-amber-200 hover:bg-amber-500/20 cursor-pointer"
          >
            <RotateCw className="h-3.5 w-3.5" />
            Reiniciar
          </button>
          <button
            type="button"
            onClick={() => sendPower('shutdown', 'Apagar PC', 'Apagará Windows en 5 segundos.', true)}
            className="col-span-2 flex items-center justify-center gap-1.5 rounded-xl border border-rose-400/25 bg-rose-500/12 py-2.5 text-xs font-semibold text-rose-200 hover:bg-rose-500/22 cursor-pointer"
          >
            <Power className="h-3.5 w-3.5" />
            Apagar equipo
          </button>
        </div>
      </div>

      {/* Smart Rules */}
      <div className="glass-card p-4 space-y-4">
        <h2 className="font-display text-[15px] font-semibold text-white">Reglas inteligentes</h2>

        {/* Countdown Timer */}
        <div className="rounded-xl bg-white/[0.03] p-3">
          <div className="flex items-center justify-between text-xs">
            <span className="flex items-center gap-1.5 font-semibold text-white">
              <Timer className="h-3.5 w-3.5 text-sky-400" />
              Temporizador
            </span>
            {rules.countdown.enabled && (
              <span className="font-mono-tech text-sky-300 tabular-nums">
                {fmtCountdown(rules.countdown.remainingSec)} → {rules.countdown.action}
              </span>
            )}
          </div>
          {rules.countdown.enabled ? (
            <button
              type="button"
              onClick={() => void applyRule({ type: 'cancel_countdown' }, 'Cancelar temporizador')}
              className="mt-2.5 w-full rounded-lg bg-rose-500/20 py-1.5 text-xs font-semibold text-rose-200 hover:bg-rose-500/30 cursor-pointer"
            >
              Cancelar temporizador
            </button>
          ) : (
            <div className="mt-2.5 flex flex-col gap-2">
              <div className="flex gap-1.5">
                {[15, 30, 60].map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setTimerMin(m)}
                    className={`flex-1 rounded-lg py-1 text-[11px] font-semibold cursor-pointer ${
                      timerMin === m ? 'bg-white text-[#06070B]' : 'bg-white/[0.06] text-slate-300'
                    }`}
                  >
                    {m} min
                  </button>
                ))}
                <select
                  value={timerAction}
                  onChange={(e) => setTimerAction(e.target.value as PowerRuleAction)}
                  className="rounded-lg bg-[#0E1320] px-2 py-1 text-[11px] text-white outline-none border border-white/10"
                >
                  <option value="screen_off">Pantalla</option>
                  <option value="sleep">Suspender</option>
                  <option value="shutdown">Apagar</option>
                </select>
              </div>
              <button
                type="button"
                onClick={() =>
                  void applyRule(
                    { type: 'set_countdown', action: timerAction, minutes: timerMin },
                    'Activar temporizador',
                  )
                }
                className="w-full rounded-lg bg-sky-500/20 py-1.5 text-xs font-semibold text-sky-200 hover:bg-sky-500/30 cursor-pointer"
              >
                Iniciar ({timerMin} min)
              </button>
            </div>
          )}
        </div>

        {/* Auto-sleep when download/load ends */}
        <div className="rounded-xl bg-white/[0.03] p-3">
          <div className="flex items-center justify-between text-xs">
            <span className="flex items-center gap-1.5 font-semibold text-white">
              <Download className="h-3.5 w-3.5 text-emerald-400" />
              Auto-acción al terminar descargas
            </span>
          </div>
          {rules.idle.enabled ? (
            <div className="mt-2.5 space-y-2">
              <div className="flex justify-between font-mono-tech text-[10px] text-slate-300">
                <span>
                  Red &lt; {rules.idle.maxNetMBs} MB/s · CPU &lt; {rules.idle.maxCpuPct}%
                </span>
                <span>
                  {fmtCountdown(rules.idle.idleElapsedSec)} / {rules.idle.durationMin}:00
                </span>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full bg-emerald-400 transition-all"
                  style={{
                    width: `${Math.min(100, (rules.idle.idleElapsedSec / (rules.idle.durationMin * 60)) * 100)}%`,
                  }}
                />
              </div>
              <button
                type="button"
                onClick={() => void applyRule({ type: 'cancel_idle' }, 'Cancelar regla automática')}
                className="w-full rounded-lg bg-rose-500/20 py-1.5 text-xs font-semibold text-rose-200 hover:bg-rose-500/30 cursor-pointer"
              >
                Desactivar regla
              </button>
            </div>
          ) : (
            <div className="mt-2.5 space-y-2">
              <div className="grid grid-cols-3 gap-1.5 font-mono-tech text-[10px]">
                <label className="flex flex-col gap-0.5 text-slate-400">
                  Red MB/s
                  <input
                    type="number"
                    step="0.5"
                    min="0.1"
                    value={idleNet}
                    onChange={(e) => setIdleNet(Number(e.target.value))}
                    className="rounded-lg border border-white/10 bg-black/30 px-2 py-1 text-xs text-white outline-none"
                  />
                </label>
                <label className="flex flex-col gap-0.5 text-slate-400">
                  CPU %
                  <input
                    type="number"
                    min="2"
                    max="90"
                    value={idleCpu}
                    onChange={(e) => setIdleCpu(Number(e.target.value))}
                    className="rounded-lg border border-white/10 bg-black/30 px-2 py-1 text-xs text-white outline-none"
                  />
                </label>
                <label className="flex flex-col gap-0.5 text-slate-400">
                  Minutos
                  <input
                    type="number"
                    min="1"
                    max="60"
                    value={idleDur}
                    onChange={(e) => setIdleDur(Number(e.target.value))}
                    className="rounded-lg border border-white/10 bg-black/30 px-2 py-1 text-xs text-white outline-none"
                  />
                </label>
              </div>
              <div className="flex gap-1.5">
                <select
                  value={idleAction}
                  onChange={(e) => setIdleAction(e.target.value as PowerRuleAction)}
                  className="rounded-lg bg-[#0E1320] px-2.5 py-1.5 text-[11px] text-white outline-none border border-white/10"
                >
                  <option value="sleep">Suspender</option>
                  <option value="screen_off">Apagar pantalla</option>
                  <option value="shutdown">Apagar</option>
                </select>
                <button
                  type="button"
                  onClick={() =>
                    void applyRule(
                      {
                        type: 'set_idle',
                        action: idleAction,
                        maxNetMBs: idleNet,
                        maxCpuPct: idleCpu,
                        durationMin: idleDur,
                      },
                      'Activar regla automática',
                    )
                  }
                  className="flex-1 rounded-lg bg-emerald-500/20 py-1.5 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/30 cursor-pointer"
                >
                  Activar vigilancia
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Top 10 Processes */}
      <div className="glass-card p-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-[15px] font-semibold text-white">Procesos activos</h2>
          <div className="flex rounded-full bg-white/[0.06] p-0.5 text-[10px] font-semibold">
            <button
              type="button"
              onClick={() => setProcSort('cpu')}
              className={`rounded-full px-2.5 py-0.5 cursor-pointer ${
                procSort === 'cpu' ? 'bg-white text-[#06070B]' : 'text-slate-400'
              }`}
            >
              CPU
            </button>
            <button
              type="button"
              onClick={() => setProcSort('ram')}
              className={`rounded-full px-2.5 py-0.5 cursor-pointer ${
                procSort === 'ram' ? 'bg-white text-[#06070B]' : 'text-slate-400'
              }`}
            >
              RAM
            </button>
          </div>
        </div>
        <div className="mt-2.5 flex flex-col divide-y divide-white/[0.06]">
          {sortedProcs.slice(0, 8).map((p) => (
            <div key={p.pid} className="flex items-center justify-between gap-2 py-2 text-xs">
              <div className="min-w-0 flex-1">
                <div className="truncate font-medium text-slate-100">{p.name}</div>
                <div className="font-mono-tech text-[10px] text-slate-400 tabular-nums">
                  CPU {p.cpuPct.toFixed(1)}% · {Math.round(p.ramMB)} MB · #{p.pid}
                </div>
              </div>
              <button
                type="button"
                onClick={() => killProc(p.pid, p.name)}
                className="flex items-center gap-1 rounded-full bg-rose-500/12 px-2.5 py-1 text-[10px] font-semibold text-rose-200 hover:bg-rose-500/25 cursor-pointer"
              >
                <Trash2 className="h-3 w-3" />
                Cerrar
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* RGB Presets & Alert Thresholds */}
      <div className="glass-card p-4 space-y-4">
        <div>
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-[15px] font-semibold text-white">
              <Palette className="h-4 w-4 text-violet-300" />
              <span>Teclado RGB (3D + Laptop)</span>
            </div>
            <span
              className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold whitespace-nowrap ${
                rgbHwReady
                  ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-200'
                  : 'border-amber-400/35 bg-amber-500/12 text-amber-200'
              }`}
            >
              {rgbHwReady ? 'Laptop sincronizado' : 'Solo 3D · Admin'}
            </span>
          </div>
          {!rgbHwReady && (
            <p className="mt-1.5 text-[11px] leading-relaxed text-slate-400">
              Windows protege la interfaz WMI del teclado HP OMEN (<code className="font-mono-tech text-slate-300">hpqBIntM</code>). Abre <strong className="text-slate-200">Iniciar-OmenTwin-Admin.bat</strong> para sincronizar también tu laptop física.
            </p>
          )}
          <div className="mt-2.5 grid grid-cols-2 gap-2">
            {RGB_PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  setRgbPreset(p.id);
                  if (rgbHwReady) {
                    void syncHardwareRgb(p.zones, `Teclado ${p.label}`);
                  }
                }}
                className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition cursor-pointer ${
                  rgbPreset === p.id
                    ? 'border-white/40 bg-white/12 text-white'
                    : 'border-white/[0.07] bg-white/[0.03] text-slate-300'
                }`}
              >
                <span className={`h-3 w-3 rounded-full bg-gradient-to-r ${p.grad}`} />
                {p.label}
              </button>
            ))}
          </div>

          {/* 4-Zone custom color pickers */}
          <div className="mt-3 grid grid-cols-4 gap-2">
            {customRgbZones.map((hex, idx) => (
              <label
                key={idx}
                className="flex flex-col items-center gap-1 rounded-xl border border-white/[0.08] bg-white/[0.03] p-2 text-[10px] font-medium text-slate-300 cursor-pointer hover:bg-white/[0.07]"
              >
                <input
                  type="color"
                  value={hex}
                  onChange={(e) => {
                    const next: [string, string, string, string] = [...customRgbZones] as [string, string, string, string];
                    next[idx] = e.target.value.toUpperCase();
                    setCustomRgbZones(next);
                  }}
                  className="h-6 w-full cursor-pointer rounded border-0 bg-transparent p-0"
                />
                <span className="font-mono-tech">Z{idx + 1}</span>
              </label>
            ))}
          </div>

          <button
            type="button"
            onClick={() => void syncHardwareRgb(customRgbZones, 'Sincronizar teclado RGB', true)}
            className={`mt-2.5 flex w-full items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-semibold transition cursor-pointer ${
              rgbHwReady
                ? 'bg-violet-500/25 text-violet-100 border border-violet-400/40 hover:bg-violet-500/35'
                : 'bg-white/[0.06] text-slate-200 border border-white/10 hover:bg-white/12'
            }`}
          >
            <Palette className="h-3.5 w-3.5" />
            Sincronizar con laptop
          </button>
        </div>

        <div className="border-t border-white/[0.07] pt-3">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-[15px] font-semibold text-white">
              <BellRing className="h-4 w-4 text-amber-300" />
              Alertas
            </span>
            <button
              type="button"
              onClick={testNotification}
              className="rounded-full bg-white/[0.07] px-2.5 py-1 text-[10px] font-semibold text-sky-200 hover:bg-white/15 cursor-pointer"
            >
              Probar aviso
            </button>
          </div>
          <div className="mt-2.5 grid grid-cols-2 gap-2 text-[11px]">
            <label className="flex flex-col gap-0.5 text-slate-400">
              GPU máx (°C)
              <input
                type="number"
                value={alertConfig.gpuTempMax}
                onChange={(e) => updateAlertConfig({ gpuTempMax: Number(e.target.value) })}
                className="font-mono-tech rounded-lg border border-white/10 bg-black/30 px-2 py-1 text-white outline-none"
              />
            </label>
            <label className="flex flex-col gap-0.5 text-slate-400">
              CPU máx (°C)
              <input
                type="number"
                value={alertConfig.cpuTempMax}
                onChange={(e) => updateAlertConfig({ cpuTempMax: Number(e.target.value) })}
                className="font-mono-tech rounded-lg border border-white/10 bg-black/30 px-2 py-1 text-white outline-none"
              />
            </label>
          </div>
          <button
            type="button"
            onClick={resetSessionPeaks}
            className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.04] py-2 text-xs font-medium text-slate-300 hover:bg-white/10 cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reiniciar picos de sesión
          </button>
        </div>
      </div>
    </div>
  );
}
