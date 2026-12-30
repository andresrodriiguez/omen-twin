import { useEffect, useState } from 'react';
import { Lock, Delete, X } from 'lucide-react';
import { useMonitorStore } from '../store/useMonitorStore';

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'del'];

export function PinModal() {
  const open = useMonitorStore((s) => s.pinModalOpen);
  const closePinModal = useMonitorStore((s) => s.closePinModal);
  const pendingAction = useMonitorStore((s) => s.pendingAction);
  const pinError = useMonitorStore((s) => s.pinError);
  const setPinError = useMonitorStore((s) => s.setPinError);
  const setAuthToken = useMonitorStore((s) => s.setAuthToken);
  const [digits, setDigits] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) {
      setDigits('');
      setSubmitting(false);
    }
  }, [open]);

  if (!open) return null;

  const submitPin = async (pin: string) => {
    setSubmitting(true);
    setPinError(null);
    try {
      const resp = await fetch('/api/auth/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pin }),
      });
      if (!resp.ok) {
        setPinError('PIN incorrecto. Revisa el código en tu PC.');
        setDigits('');
        setSubmitting(false);
        return;
      }
      const data = (await resp.json()) as { token: string };
      setAuthToken(data.token);
      const pending = pendingAction;
      closePinModal();
      if (pending) {
        await pending.run(data.token);
      }
    } catch {
      setPinError('No se pudo conectar con el servidor.');
      setDigits('');
    } finally {
      setSubmitting(false);
    }
  };

  const handleKey = (k: string) => {
    if (submitting) return;
    if (k === 'del') {
      setDigits((d) => d.slice(0, -1));
      setPinError(null);
      return;
    }
    if (!k || digits.length >= 4) return;
    const next = digits + k;
    setDigits(next);
    if (next.length === 4) {
      void submitPin(next);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-md">
      <div className="liquid-glass relative w-full max-w-[320px] rounded-[28px] p-6 text-center">
        <button
          type="button"
          onClick={closePinModal}
          className="absolute right-4 top-4 rounded-full p-1.5 text-slate-400 hover:bg-white/10 hover:text-white cursor-pointer"
          aria-label="Cerrar PIN"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-sky-400/30 bg-sky-500/15 text-sky-300">
          <Lock className="h-5 w-5" />
        </div>
        <h2 className="font-display mt-3 text-lg font-semibold text-white">Introduce el PIN</h2>
        <p className="mt-1 text-xs text-slate-400">
          {pendingAction?.label
            ? `Protegido: ${pendingAction.label}`
            : 'Desbloquea los controles remotos de tu HP OMEN 16.'}
        </p>

        {/* 4 PIN dots */}
        <div className="mt-5 flex items-center justify-center gap-3.5">
          {[0, 1, 2, 3].map((idx) => (
            <span
              key={idx}
              className={`h-3.5 w-3.5 rounded-full border transition-all ${
                idx < digits.length
                  ? 'border-sky-300 bg-sky-300 scale-110 shadow-[0_0_12px_rgba(56,189,248,0.8)]'
                  : 'border-white/25 bg-white/5'
              }`}
            />
          ))}
        </div>

        {pinError && <p className="mt-3 text-xs font-medium text-rose-300">{pinError}</p>}

        {/* Numeric keypad */}
        <div className="mt-6 grid grid-cols-3 gap-2.5">
          {KEYS.map((k, idx) => {
            if (!k) return <div key={idx} />;
            if (k === 'del') {
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => handleKey('del')}
                  className="flex h-13 items-center justify-center rounded-2xl bg-white/[0.04] text-slate-300 transition hover:bg-white/10 active:scale-95 cursor-pointer"
                  aria-label="Borrar dígito"
                >
                  <Delete className="h-5 w-5" />
                </button>
              );
            }
            return (
              <button
                key={idx}
                type="button"
                disabled={submitting}
                onClick={() => handleKey(k)}
                className="font-display flex h-13 items-center justify-center rounded-2xl border border-white/[0.08] bg-white/[0.06] text-xl font-medium text-white transition hover:bg-white/[0.13] active:scale-95 cursor-pointer"
              >
                {k}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
