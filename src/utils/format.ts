export function fmtTemp(v: number | null | undefined): string {
  if (typeof v !== 'number' || !Number.isFinite(v) || v <= 0) return '—';
  return `${Math.round(v)} °C`;
}

export function fmtWatts(v: number | null | undefined): string {
  if (typeof v !== 'number' || !Number.isFinite(v)) return '— W';
  return `${v.toFixed(1).replace('.', ',')} W`;
}

export function fmtPct(v: number | null | undefined, digits = 0): string {
  if (typeof v !== 'number' || !Number.isFinite(v)) return '0 %';
  return `${v.toFixed(digits).replace('.', ',')} %`;
}

export function fmtMbps(v: number): string {
  if (!Number.isFinite(v) || v < 0.05) return '0,0 Mbps';
  if (v >= 100) return `${Math.round(v)} Mbps`;
  return `${v.toFixed(1).replace('.', ',')} Mbps`;
}

export function fmtUptime(sec: number): string {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  if (h >= 24) {
    const d = Math.floor(h / 24);
    return `${d}d ${h % 24}h`;
  }
  return `${h}h ${m}m`;
}

export function fmtClock(ts: number): string {
  return new Date(ts).toLocaleTimeString('es-ES', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export function fmtCountdown(sec: number): string {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}
