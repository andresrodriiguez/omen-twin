import { X, Cpu, Fan, HardDrive, CheckCircle2 } from 'lucide-react';
import { useMonitorStore } from '../store/useMonitorStore';

export function LhmGuideModal() {
  const open = useMonitorStore((s) => s.lhmGuideOpen);
  const setOpen = useMonitorStore((s) => s.setLhmGuideOpen);
  const sensorSource = useMonitorStore((s) => s.liveFrame?.sensorSource ?? 'standard');

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/72 p-4 backdrop-blur-md">
      <div className="liquid-glass relative w-full max-w-[420px] rounded-[28px] p-6">
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="absolute right-4 top-4 rounded-full p-1.5 text-slate-400 hover:bg-white/10 hover:text-white cursor-pointer"
          aria-label="Cerrar guía"
        >
          <X className="h-4 w-4" />
        </button>

        <h2 className="font-display text-lg font-semibold text-white">
          Modo Pro con LibreHardwareMonitor
        </h2>
        <p className="mt-1 text-xs text-slate-400">
          {sensorSource === 'lhm'
            ? '¡LibreHardwareMonitor ya está conectado! Estás viendo sensores de hardware exactos.'
            : 'OMEN Twin ya funciona sin instalar nada extra. Si deseas sensores profundos, puedes abrir LibreHardwareMonitor:'}
        </p>

        <div className="mt-4 grid grid-cols-3 gap-2 text-center text-[11px]">
          <div className="rounded-xl bg-white/[0.04] p-2.5">
            <Cpu className="mx-auto h-4 w-4 text-sky-400" />
            <div className="mt-1 font-medium text-white">Ryzen 7</div>
            <div className="text-[10px] text-slate-400">Tctl/Tdie + W</div>
          </div>
          <div className="rounded-xl bg-white/[0.04] p-2.5">
            <Fan className="mx-auto h-4 w-4 text-violet-400" />
            <div className="mt-1 font-medium text-white">Ventiladores</div>
            <div className="text-[10px] text-slate-400">RPM exactas</div>
          </div>
          <div className="rounded-xl bg-white/[0.04] p-2.5">
            <HardDrive className="mx-auto h-4 w-4 text-amber-300" />
            <div className="mt-1 font-medium text-white">NVMe/RAM</div>
            <div className="text-[10px] text-slate-400">Temp. real</div>
          </div>
        </div>

        <ol className="mt-4 space-y-2 text-xs leading-relaxed text-slate-300">
          <li className="flex gap-2">
            <span className="font-mono-tech text-sky-300">1.</span>
            <span>Descarga <strong>LibreHardwareMonitor</strong> (gratuito y open source) y ábrelo como Administrador.</span>
          </li>
          <li className="flex gap-2">
            <span className="font-mono-tech text-sky-300">2.</span>
            <span>Ve a <em>Options → Remote Web Server → Run</em> (puerto por defecto <code className="font-mono-tech text-white">8085</code>).</span>
          </li>
          <li className="flex gap-2">
            <span className="font-mono-tech text-sky-300">3.</span>
            <span>OMEN Twin lo detecta automáticamente en menos de 15 segundos y activa el badge <strong className="text-emerald-300">LHM Pro</strong>.</span>
          </li>
        </ol>

        {sensorSource === 'lhm' && (
          <div className="mt-4 flex items-center gap-2 rounded-xl border border-emerald-400/30 bg-emerald-500/15 px-3 py-2 text-xs text-emerald-200">
            <CheckCircle2 className="h-4 w-4" />
            <span>Conexión activa en http://127.0.0.1:8085</span>
          </div>
        )}
      </div>
    </div>
  );
}
