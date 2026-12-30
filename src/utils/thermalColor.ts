import * as THREE from 'three';

const STOPS: Array<{ t: number; r: number; g: number; b: number }> = [
  { t: 20, r: 0x1e, g: 0x1b, b: 0x4b }, // Deep indigo
  { t: 40, r: 0x7e, g: 0x22, b: 0xce }, // Violet
  { t: 58, r: 0xec, g: 0x48, b: 0x99 }, // FLIR Magenta
  { t: 75, r: 0xf9, g: 0x73, b: 0x16 }, // Thermal Orange
  { t: 92, r: 0xfe, g: 0xf0, b: 0x8a }, // White-hot yellow
];

export function tempToRgb(tempC: number): { r: number; g: number; b: number } {
  if (tempC <= STOPS[0].t) return { r: STOPS[0].r, g: STOPS[0].g, b: STOPS[0].b };
  for (let i = 0; i < STOPS.length - 1; i++) {
    const a = STOPS[i];
    const b = STOPS[i + 1];
    if (tempC <= b.t) {
      const f = (tempC - a.t) / (b.t - a.t);
      return {
        r: Math.round(a.r + (b.r - a.r) * f),
        g: Math.round(a.g + (b.g - a.g) * f),
        b: Math.round(a.b + (b.b - a.b) * f),
      };
    }
  }
  const last = STOPS[STOPS.length - 1];
  return { r: last.r, g: last.g, b: last.b };
}

export function tempToHex(tempC: number): string {
  const { r, g, b } = tempToRgb(tempC);
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
}

export function writeTempToColor(tempC: number, target: THREE.Color): THREE.Color {
  const { r, g, b } = tempToRgb(tempC);
  return target.setRGB(r / 255, g / 255, b / 255);
}

export function tempSeverityClass(tempC: number): string {
  if (tempC >= 82) return 'text-amber-300';
  if (tempC >= 68) return 'text-pink-400';
  if (tempC >= 52) return 'text-violet-300';
  return 'text-sky-300';
}
