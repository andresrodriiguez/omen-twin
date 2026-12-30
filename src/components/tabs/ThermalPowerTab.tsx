import { Fan, BatteryCharging, Battery, HardDrive, Wifi, ShieldCheck, Info } from 'lucide-react';
import { selectActiveFrame, useMonitorStore } from '../../store/useMonitorStore';
import { Sparkline } from '../Sparkline';
import { fmtMbps, fmtTemp, fmtUptime } from '../../utils/format';

export function ThermalPowerTab() {
  const frame = useMonitorStore(selectActiveFrame);
  const history = useMonitorStore((s) => s.history);
  const setLhmGuideOpen = useMonitorStore((s) => s.setLhmGuideOpen);
  if (!frame) return null;

  const downSeries = history.slice(-40).map((s) => s.downMbps);
  const upSeries = history.slice(-40).map((s) => s.upMbps);
  const diskPct = frame.storage.totalGB > 0 ? (frame.storage.usedGB / frame.storage.totalGB) * 100 : 0;
  const freeGB = Math.max(0, frame.storage.totalGB - frame.storage.usedGB);

  return (
    <div className="flex flex-col gap-4">
      {/* Dual OMEN Tempest Fans */}
      <div className="glass-card p-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-[15px] font-semibold text-white">
            <Fan className="h-4 w-4 mode-accent-text" />
            <span>OMEN Tempest Cooling</span>
          </div>
          <button
            type="button"
            onClick={() => setLhmGuideOpen(true)}
            className="flex items-center gap-1 rounded-full border border-white/10 bg-white/[0.05] px-2.5 py-0.5 text-[10px] font-semibold text-sky-300 transition hover:bg-white/10 cursor-pointer"
          >
            <Info className="h-3 w-3" />
            {frame.fans[0]?.estimated ? 'Estimado · Mejorar' : 'LHM Real'}
          </button>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2.5">
          {frame.fans.map((fan, i) => {
            const spinSec = Math.max(0.28, 2.2 - (fan.pct / 100) * 1.9);
            return (
              <div key={i} className="rounded-xl border border-white/[0.07] bg-white/[0.03] p-3">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/10 bg-[#080B12]">
                    <Fan
                      className="h-5 w-5 text-sky-300 animate-spin"
                      style={{ animationDuration: `${spinSec}s` }}
                    />
                  </div>
                  <div className="min-w-0">
                    <div className="truncate text-xs font-semibold text-white">{fan.name}</div>
                    <div className="font-mono-tech text-[11px] text-slate-400 tabular-nums">
                      {fan.rpm} rpm · {Math.round(fan.pct)}%
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Battery 73 Wh */}
      <div className="glass-card p-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-[15px] font-semibold text-white">
            {frame.battery.charging ? (
              <BatteryCharging className="h-4 w-4 text-sky-400" />
            ) : (
              <Battery className="h-4 w-4 text-emerald-400" />
            )}
            <span>Batería</span>
          </div>
          <span className="font-display text-xl font-semibold text-white tabular-nums">
            {frame.battery.pct}%
          </span>
        </div>

        <div className="mt-3 grid grid-cols-4 gap-1.5">
          {[0, 1, 2, 3].map((i) => {
            const active = frame.battery.pct >= (i + 1) * 25 - 12;
            const low = frame.battery.pct <= 18;
            return (
              <div
                key={i}
                className={`h-2.5 rounded-full transition-all ${
                  active
                    ? low
                      ? 'bg-rose-400'
                      : frame.battery.charging
                        ? 'bg-sky-400'
                        : 'bg-emerald-400'
                    : 'bg-white/[0.08]'
                }`}
              />
            );
          })}
        </div>

        <div className="mt-3 grid grid-cols-3 gap-2 text-center font-mono-tech text-[11px]">
          <div className="rounded-lg bg-white/[0.03] py-2">
            <div className="text-slate-400">Capacidad</div>
            <div className="text-white tabular-nums">{frame.battery.remainingWh.toFixed(1)} Wh</div>
          </div>
          <div className="rounded-lg bg-white/[0.03] py-2">
            <div className="text-slate-400">Salud</div>
            <div className="text-emerald-300 tabular-nums">{Math.round(frame.battery.healthPct)}%</div>
          </div>
          <div className="rounded-lg bg-white/[0.03] py-2">
            <div className="text-slate-400">Voltaje</div>
            <div className="text-white tabular-nums">{frame.battery.voltageV.toFixed(2)} V</div>
          </div>
        </div>
        <div className="mt-2 flex items-center justify-between text-[11px] text-slate-400">
          <span>
            {frame.battery.charging
              ? 'Conectada y cargando'
              : frame.battery.acOnline
                ? 'Conectada a corriente'
                : 'Usando batería'}
          </span>
          <span>Uptime: {fmtUptime(frame.system.uptimeSec)}</span>
        </div>
      </div>

      {/* NVMe Storage */}
      <div className="glass-card p-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-[15px] font-semibold text-white">
            <HardDrive className="h-4 w-4 text-amber-300" />
            <span>WD PC SN810 NVMe</span>
          </div>
          <span className="font-mono-tech text-xs text-slate-300 tabular-nums">
            {fmtTemp(frame.storage.tempC)}
          </span>
        </div>
        <div className="mt-2.5 h-2 overflow-hidden rounded-full bg-white/[0.08]">
          <div
            className="h-full rounded-full bg-gradient-to-r from-amber-400 to-orange-400"
            style={{ width: `${Math.min(100, diskPct)}%` }}
          />
        </div>
        <div className="mt-2 flex items-center justify-between font-mono-tech text-[11px] text-slate-400 tabular-nums">
          <span>{frame.storage.usedGB.toFixed(0)} GB usados · {freeGB.toFixed(0)} GB libres</span>
          <span>R {frame.storage.readMBs} · W {frame.storage.writeMBs} MB/s</span>
        </div>
      </div>

      {/* Network Wi-Fi 6E & ProtonVPN */}
      <div className="glass-card p-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-[15px] font-semibold text-white">
            <Wifi className="h-4 w-4 text-sky-400" />
            <span className="truncate max-w-[160px]">{frame.network.wifiSsid}</span>
          </div>
          {frame.network.vpnActive && (
            <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/35 bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-200">
              <ShieldCheck className="h-3 w-3" />
              {frame.network.vpnName || 'VPN'}
            </span>
          )}
        </div>
        <div className="mt-3 grid grid-cols-2 gap-3">
          <div>
            <div className="font-mono-tech text-[11px] text-slate-400">↓ Bajada</div>
            <div className="font-display text-lg font-semibold text-white tabular-nums">
              {fmtMbps(frame.network.downMbps)}
            </div>
            <Sparkline values={downSeries} width={135} height={24} min={0} color="#38BDF8" />
          </div>
          <div>
            <div className="font-mono-tech text-[11px] text-slate-400">↑ Subida</div>
            <div className="font-display text-lg font-semibold text-white tabular-nums">
              {fmtMbps(frame.network.upMbps)}
            </div>
            <Sparkline values={upSeries} width={135} height={24} min={0} color="#A855F7" />
          </div>
        </div>
        <div className="mt-2 font-mono-tech text-[10px] text-slate-500 tabular-nums">
          Señal {frame.network.wifiSignalPct}% · Enlace {frame.network.wifiLinkMbps} Mbps
        </div>
      </div>
    </div>
  );
}
