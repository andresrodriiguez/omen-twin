import { useState } from 'react';
import { X, Copy, Check, Smartphone, Shield, RefreshCw } from 'lucide-react';
import { useMonitorStore } from '../store/useMonitorStore';

export function QrConnectModal() {
  const open = useMonitorStore((s) => s.qrModalOpen);
  const setOpen = useMonitorStore((s) => s.setQrModalOpen);
  const info = useMonitorStore((s) => s.info);
  const setInfo = useMonitorStore((s) => s.setInfo);
  const showToast = useMonitorStore((s) => s.showToast);
  const [copied, setCopied] = useState(false);
  const [newPin, setNewPin] = useState('');

  if (!open || !info) return null;

  const copyUrl = async () => {
    try {
      await navigator.clipboard.writeText(info.lanUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {}
  };

  const updatePin = async () => {
    if (!/^\d{4}$/.test(newPin)) {
      showToast('El PIN debe tener exactamente 4 dígitos.', 'warn');
      return;
    }
    const resp = await fetch('/api/auth/pin', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pin: newPin }),
    });
    if (resp.ok) {
      setInfo({ ...info, pin: newPin });
      setNewPin('');
      showToast('PIN actualizado correctamente.', 'info');
    } else {
      showToast('No se pudo actualizar el PIN (hazlo desde el PC o con sesión activa).', 'error');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/72 p-4 backdrop-blur-md">
      <div className="liquid-glass relative w-full max-w-[390px] rounded-[28px] p-6">
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="absolute right-4 top-4 rounded-full p-1.5 text-slate-400 hover:bg-white/10 hover:text-white cursor-pointer"
          aria-label="Cerrar QR"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="flex items-center gap-2 text-white">
          <Smartphone className="h-5 w-5 text-sky-400" />
          <h2 className="font-display text-lg font-semibold">Conectar desde el móvil</h2>
        </div>
        <p className="mt-1 text-xs text-slate-400">
          Escanea este código QR con tu teléfono conectado a la misma red Wi-Fi.
        </p>

        {info.qrDataUrl && (
          <div className="mx-auto mt-4 flex w-fit items-center justify-center rounded-2xl bg-[#F4F7FB] p-3 shadow-2xl">
            <img src={info.qrDataUrl} alt="QR de conexión móvil" className="h-44 w-44 rounded-lg" />
          </div>
        )}

        <div className="mt-4 flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2">
          <span className="font-mono-tech truncate text-xs text-sky-200">{info.lanUrl}</span>
          <button
            type="button"
            onClick={copyUrl}
            className="flex shrink-0 items-center gap-1 rounded-lg bg-white/10 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-white/20 cursor-pointer"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-emerald-300" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? 'Copiado' : 'Copiar'}
          </button>
        </div>

        {/* Loopback-only PIN viewer & updater */}
        {info.pin && (
          <div className="mt-3 rounded-xl border border-amber-400/25 bg-amber-500/[0.07] p-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-200">
                <Shield className="h-3.5 w-3.5" />
                <span>PIN de control remoto</span>
              </div>
              <span className="font-mono-tech text-base font-bold tracking-[0.22em] text-white">
                {info.pin}
              </span>
            </div>
            <div className="mt-2.5 flex gap-2">
              <input
                type="text"
                inputMode="numeric"
                maxLength={4}
                value={newPin}
                onChange={(e) => setNewPin(e.target.value.replace(/\D/g, ''))}
                placeholder="Nuevo PIN (4 díg.)"
                className="font-mono-tech flex-1 rounded-lg border border-white/10 bg-black/30 px-2.5 py-1.5 text-xs text-white placeholder-slate-500 outline-none focus:border-sky-400/50"
              />
              <button
                type="button"
                onClick={updatePin}
                className="flex items-center gap-1 rounded-lg bg-white/10 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/20 cursor-pointer"
              >
                <RefreshCw className="h-3 w-3" />
                Cambiar
              </button>
            </div>
          </div>
        )}

        <div className="mt-3 space-y-1 text-[11px] leading-relaxed text-slate-400">
          <p><strong className="text-slate-200">Instalar como app (PWA):</strong> abre en Safari/Chrome → <em>Compartir / Menú</em> → <em>Añadir a pantalla de inicio</em>.</p>
          <p><strong className="text-slate-200">¿No carga en el móvil?</strong> Ejecuta <code className="font-mono-tech text-slate-200">Permitir-Firewall.ps1</code> como Administrador en Windows.</p>
        </div>
      </div>
    </div>
  );
}
