import { useEffect, useRef } from 'react';
import { useMonitorStore } from '../store/useMonitorStore';
import type { InfoResponse, WsPayload } from '../types/telemetry';

export async function secureApiRequest(
  path: string,
  options: RequestInit & { actionLabel?: string } = {},
): Promise<Response | null> {
  const store = useMonitorStore.getState();
  const headers = new Headers(options.headers);
  if (store.authToken) {
    headers.set('Authorization', `Bearer ${store.authToken}`);
  }
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const resp = await fetch(path, { ...options, headers });
  if (resp.status === 401) {
    store.setAuthToken(null);
    store.openPinModal({
      label: options.actionLabel ?? 'Acción protegida',
      run: async (newToken) => {
        const retryHeaders = new Headers(options.headers);
        retryHeaders.set('Authorization', `Bearer ${newToken}`);
        if (options.body && !retryHeaders.has('Content-Type')) {
          retryHeaders.set('Content-Type', 'application/json');
        }
        const retry = await fetch(path, { ...options, headers: retryHeaders });
        if (!retry.ok) {
          const data = await retry.json().catch(() => ({}));
          store.showToast(data.error || 'No se pudo completar la acción.', 'error');
        } else {
          store.showToast(`${options.actionLabel ?? 'Listo'} ejecutado.`, 'info');
        }
      },
    });
    return null;
  }
  return resp;
}

export function triggerAlertNotification(kind: string, message: string): void {
  const store = useMonitorStore.getState();
  store.pushAlert({ id: `${kind}-${Date.now()}`, kind: kind as any, message, timestamp: Date.now() });
  store.showToast(message, 'warn');
  if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
    try {
      navigator.vibrate([120, 60, 120]);
    } catch {}
  }
  if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
    try {
      new Notification('OMEN Twin', { body: message, icon: '/icon-192.png' });
    } catch {}
  }
}

export function useTelemetrySocket(): void {
  const lastAlertRef = useRef<Record<string, number>>({});

  // Initial HTTP bootstrap + WebSocket stream
  useEffect(() => {
    let ws: WebSocket | null = null;
    let reconnectTimer: number | null = null;
    let unmounted = false;

    const loadBootstrap = async () => {
      try {
        const [infoRes, histRes] = await Promise.all([fetch('/api/info'), fetch('/api/history')]);
        if (infoRes.ok) {
          const info = (await infoRes.json()) as InfoResponse;
          if (!unmounted) useMonitorStore.getState().setInfo(info);
        }
        if (histRes.ok) {
          const hist = await histRes.json();
          if (!unmounted && Array.isArray(hist.samples)) {
            useMonitorStore.getState().setHistoryBootstrap(hist.samples, hist.peaks, hist.rules);
          }
        }
      } catch {
        // Retry gracefully via WebSocket
      }
    };

    const connect = () => {
      if (unmounted) return;
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const url = `${proto}//${window.location.host}/ws`;
      ws = new WebSocket(url);

      ws.onopen = () => {
        if (!unmounted) useMonitorStore.getState().setConnected(true);
      };

      ws.onmessage = (event) => {
        try {
          const payload = JSON.parse(event.data) as WsPayload;
          if (payload.type !== 'telemetry') return;
          const store = useMonitorStore.getState();
          store.ingestTelemetry(payload.frame, payload.peaks, payload.rules, payload.alerts);

          // Check user-configured thresholds with 60s cooldown
          const cfg = store.alertConfig;
          if (!cfg.enabled) return;
          const now = Date.now();
          const check = (key: string, tripped: boolean, msg: string) => {
            if (!tripped) return;
            const prev = lastAlertRef.current[key] ?? 0;
            if (now - prev > 60_000) {
              lastAlertRef.current[key] = now;
              triggerAlertNotification(key, msg);
            }
          };

          check(
            'gpu_temp',
            payload.frame.gpu.tempC >= cfg.gpuTempMax,
            `GPU a ${Math.round(payload.frame.gpu.tempC)} °C (umbral ${cfg.gpuTempMax} °C)`,
          );
          check(
            'cpu_temp',
            payload.frame.cpu.tempC >= cfg.cpuTempMax,
            `CPU a ${Math.round(payload.frame.cpu.tempC)} °C (umbral ${cfg.cpuTempMax} °C)`,
          );
          check(
            'battery_low',
            payload.frame.battery.discharging && payload.frame.battery.pct <= cfg.batteryLowPct && payload.frame.battery.pct > 0,
            `Batería baja: ${payload.frame.battery.pct} %`,
          );
          check(
            'battery_high',
            payload.frame.battery.charging && payload.frame.battery.pct >= cfg.batteryHighPct,
            `Batería cargada al ${payload.frame.battery.pct} %`,
          );
        } catch {}
      };

      ws.onclose = () => {
        if (unmounted) return;
        useMonitorStore.getState().setConnected(false);
        reconnectTimer = window.setTimeout(connect, 1800);
      };

      ws.onerror = () => {
        ws?.close();
      };
    };

    void loadBootstrap();
    connect();

    return () => {
      unmounted = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      ws?.close();
    };
  }, []);

  // Thermal replay playback timer
  const replayPlaying = useMonitorStore((s) => s.replayPlaying);
  const replayMode = useMonitorStore((s) => s.replayMode);
  const replaySpeed = useMonitorStore((s) => s.replaySpeed);

  useEffect(() => {
    if (!replayMode || !replayPlaying) return;
    const id = window.setInterval(() => {
      const s = useMonitorStore.getState();
      const next = s.replayIndex + s.replaySpeed;
      if (next >= s.history.length - 1) {
        s.setReplayIndex(Math.max(0, s.history.length - 1));
        s.setReplayPlaying(false);
      } else {
        s.setReplayIndex(next);
      }
    }, 1000);
    return () => clearInterval(id);
  }, [replayMode, replayPlaying, replaySpeed]);

  // Live desktop screen preview poller (only runs when explicitly enabled + authenticated)
  const screenEnabled = useMonitorStore((s) => s.screenPreviewEnabled);
  const authToken = useMonitorStore((s) => s.authToken);

  useEffect(() => {
    if (!screenEnabled) {
      useMonitorStore.getState().setScreenTextureUrl(null);
      return;
    }
    if (!authToken) {
      useMonitorStore.getState().openPinModal({
        label: 'Vista previa de pantalla',
        run: async () => {
          useMonitorStore.getState().setScreenPreviewEnabled(true);
        },
      });
      return;
    }

    let cancelled = false;
    const fetchShot = async () => {
      try {
        const resp = await fetch(`/api/screen?t=${Date.now()}`, {
          headers: { Authorization: `Bearer ${authToken}` },
          cache: 'no-store',
        });
        if (resp.status === 401) {
          useMonitorStore.getState().setAuthToken(null);
          useMonitorStore.getState().setScreenPreviewEnabled(false);
          return;
        }
        if (!resp.ok || cancelled) return;
        const blob = await resp.blob();
        if (cancelled) return;
        const objUrl = URL.createObjectURL(blob);
        useMonitorStore.getState().setScreenTextureUrl(objUrl);
      } catch {}
    };

    void fetchShot();
    const timer = window.setInterval(fetchShot, 2000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [screenEnabled, authToken]);
}
