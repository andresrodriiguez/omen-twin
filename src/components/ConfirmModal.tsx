import { AlertTriangle } from 'lucide-react';
import { useMonitorStore } from '../store/useMonitorStore';

export function ConfirmModal() {
  const req = useMonitorStore((s) => s.confirmRequest);
  const setReq = useMonitorStore((s) => s.setConfirmRequest);

  if (!req) return null;

  const confirm = async () => {
    const fn = req.onConfirm;
    setReq(null);
    await fn();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/72 p-4 backdrop-blur-md">
      <div className="liquid-glass w-full max-w-[340px] rounded-[26px] p-5">
        <div className="flex items-start gap-3">
          <div
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
              req.danger ? 'bg-rose-500/20 text-rose-300' : 'bg-sky-500/20 text-sky-300'
            }`}
          >
            <AlertTriangle className="h-5 w-5" />
          </div>
          <div>
            <h3 className="font-display text-base font-semibold text-white">{req.title}</h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-300">{req.description}</p>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setReq(null)}
            className="rounded-full border border-white/12 bg-white/[0.05] py-2 text-xs font-semibold text-slate-200 hover:bg-white/10 cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={() => void confirm()}
            className={`rounded-full py-2 text-xs font-semibold transition cursor-pointer ${
              req.danger
                ? 'bg-rose-500 text-white hover:bg-rose-400'
                : 'bg-white text-[#06070B] hover:bg-slate-200'
            }`}
          >
            {req.confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
