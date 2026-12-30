import { CheckCircle2, AlertTriangle, XCircle } from 'lucide-react';
import { useMonitorStore } from '../store/useMonitorStore';

export function ToastBanner() {
  const toast = useMonitorStore((s) => s.toast);
  if (!toast) return null;

  const Icon = toast.tone === 'error' ? XCircle : toast.tone === 'warn' ? AlertTriangle : CheckCircle2;
  const toneClass =
    toast.tone === 'error'
      ? 'border-rose-400/40 bg-rose-950/85 text-rose-100'
      : toast.tone === 'warn'
        ? 'border-amber-400/40 bg-amber-950/85 text-amber-100'
        : 'border-sky-400/35 bg-[#0B1220]/90 text-slate-100';

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-20 z-[60] flex justify-center px-4 md:bottom-6 md:right-[436px]">
      <div className={`flex items-center gap-2 rounded-full border px-4 py-2 text-xs font-medium shadow-2xl backdrop-blur-lg ${toneClass}`}>
        <Icon className="h-3.5 w-3.5 shrink-0" />
        <span>{toast.message}</span>
      </div>
    </div>
  );
}
