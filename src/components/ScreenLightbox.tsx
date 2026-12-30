import { X, RefreshCw, EyeOff } from 'lucide-react';
import { useMonitorStore } from '../store/useMonitorStore';

export function ScreenLightbox() {
  const open = useMonitorStore((s) => s.screenLightboxOpen);
  const setOpen = useMonitorStore((s) => s.setScreenLightboxOpen);
  const url = useMonitorStore((s) => s.screenTextureUrl);
  const setScreenPreviewEnabled = useMonitorStore((s) => s.setScreenPreviewEnabled);
  const authToken = useMonitorStore((s) => s.authToken);
  const setScreenTextureUrl = useMonitorStore((s) => s.setScreenTextureUrl);

  if (!open) return null;

  const manualRefresh = async () => {
    if (!authToken) return;
    const resp = await fetch(`/api/screen?t=${Date.now()}`, {
      headers: { Authorization: `Bearer ${authToken}` },
      cache: 'no-store',
    });
    if (resp.ok) {
      const blob = await resp.blob();
      setScreenTextureUrl(URL.createObjectURL(blob));
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/82 p-4 backdrop-blur-md">
      <div className="liquid-glass flex w-full max-w-4xl flex-col gap-3 rounded-[24px] p-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-cyan-400 animate-pulse" />
            <h2 className="font-display text-base font-semibold text-white">Vista en vivo del escritorio</h2>
            <span className="font-mono-tech text-[10px] text-slate-400">cada 2 s</span>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={manualRefresh}
              className="flex items-center gap-1 rounded-full bg-white/10 px-3 py-1.5 text-xs font-medium text-white hover:bg-white/20 cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Actualizar
            </button>
            <button
              type="button"
              onClick={() => {
                setScreenPreviewEnabled(false);
                setOpen(false);
              }}
              className="flex items-center gap-1 rounded-full bg-rose-500/20 px-3 py-1.5 text-xs font-medium text-rose-200 hover:bg-rose-500/30 cursor-pointer"
            >
              <EyeOff className="h-3.5 w-3.5" />
              Detener
            </button>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded-full p-1.5 text-slate-400 hover:bg-white/10 hover:text-white cursor-pointer"
              aria-label="Cerrar vista de pantalla"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="relative overflow-hidden rounded-xl border border-white/10 bg-black aspect-video flex items-center justify-center">
          {url ? (
            <img src={url} alt="Escritorio en vivo" className="h-full w-full object-contain" />
          ) : (
            <span className="text-xs text-slate-400">Capturando pantalla…</span>
          )}
        </div>
      </div>
    </div>
  );
}
