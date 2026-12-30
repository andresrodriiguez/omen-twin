import os from 'os';
import QRCode from 'qrcode';

export interface NetCandidate {
  name: string;
  address: string;
}

const BLOCKED_NAMES = [
  'proton',
  'wireguard',
  'tailscale',
  'zerotier',
  'vethernet',
  'wsl',
  'hyper-v',
  'vmware',
  'virtualbox',
  'vbox',
  'loopback',
  'bluetooth',
  'teredo',
  'isatap',
  'nordlynx',
  'openvpn',
  'tap-',
  'tun',
  'docker',
];

export function isLanCandidate(name: string, ip: string): boolean {
  const lower = name.toLowerCase();
  if (BLOCKED_NAMES.some((b) => lower.includes(b))) return false;
  if (
    ip.startsWith('127.') ||
    ip.startsWith('169.254.') ||
    ip.startsWith('10.2.') ||
    ip.startsWith('100.')
  ) {
    return false;
  }
  return ip.startsWith('192.168.') || ip.startsWith('10.') || ip.startsWith('172.');
}

function ifacePriority(name: string): number {
  const lower = name.toLowerCase();
  if (lower.includes('wi-fi') || lower.includes('wifi') || lower.includes('wlan')) return 0;
  if (lower.includes('ethernet') || lower.includes('lan')) return 1;
  return 2;
}

export function pickBestLanIp(interfaces: NetCandidate[]): string {
  const valid = interfaces
    .filter((i) => isLanCandidate(i.name, i.address))
    .sort((a, b) => ifacePriority(a.name) - ifacePriority(b.name));
  return valid[0]?.address ?? '127.0.0.1';
}

export function detectLanIp(): string {
  const raw = os.networkInterfaces();
  const candidates: NetCandidate[] = [];
  for (const [name, list] of Object.entries(raw)) {
    if (!list) continue;
    for (const info of list) {
      if (info.family === 'IPv4' && !info.internal) {
        candidates.push({ name, address: info.address });
      }
    }
  }
  return pickBestLanIp(candidates);
}

export async function generateQrDataUrl(content: string): Promise<string> {
  return QRCode.toDataURL(content, {
    width: 320,
    margin: 2,
    color: {
      dark: '#0A0D14',
      light: '#F4F7FB',
    },
  });
}
