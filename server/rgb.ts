export type RgbPresetId = 'spectrum' | 'cyber' | 'crimson' | 'thermal';
export type RgbTuple = [number, number, number];

export const RGB_PRESET_ZONES: Record<RgbPresetId, [string, string, string, string]> = {
  spectrum: ['#38BDF8', '#818CF8', '#C084FC', '#EC4899'],
  cyber: ['#06B6D4', '#22D3EE', '#3B82F6', '#60A5FA'],
  crimson: ['#EF4444', '#F43F5E', '#EC4899', '#F97316'],
  thermal: ['#7E22CE', '#EC4899', '#F97316', '#FEF08A'],
};

export function parseHexToRgb(hex: string): RgbTuple | null {
  const clean = hex.trim().replace(/^#/, '');
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return null;
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

function clampByte(n: unknown): number | null {
  const num = Number(n);
  if (!Number.isFinite(num)) return null;
  return Math.max(0, Math.min(255, Math.round(num)));
}

export function normalizeZonesPayload(input: unknown): [RgbTuple, RgbTuple, RgbTuple, RgbTuple] | null {
  if (!Array.isArray(input) || input.length !== 4) return null;
  const result: RgbTuple[] = [];
  for (const item of input) {
    if (typeof item === 'string') {
      const parsed = parseHexToRgb(item);
      if (!parsed) return null;
      result.push(parsed);
    } else if (Array.isArray(item) && item.length === 3) {
      const r = clampByte(item[0]);
      const g = clampByte(item[1]);
      const b = clampByte(item[2]);
      if (r === null || g === null || b === null) return null;
      result.push([r, g, b]);
    } else {
      return null;
    }
  }
  return result as [RgbTuple, RgbTuple, RgbTuple, RgbTuple];
}
