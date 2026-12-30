export interface LhmSnapshot {
  online: boolean;
  cpuTempC: number | null;
  cpuWatts: number | null;
  fanRpms: Array<{ label: string; rpm: number }>;
  nvmeTempC: number | null;
  ramTempsC: number[];
}

const EMPTY_SNAPSHOT: LhmSnapshot = {
  online: false,
  cpuTempC: null,
  cpuWatts: null,
  fanRpms: [],
  nvmeTempC: null,
  ramTempsC: [],
};

interface LhmNode {
  Text?: string;
  Value?: string;
  Children?: LhmNode[];
}

function parseSensorNum(raw: string): number | null {
  const token = raw.trim().split(/\s+/)[0]?.replace(',', '.');
  if (!token) return null;
  const n = Number(token);
  return Number.isFinite(n) ? n : null;
}

function walkNode(node: LhmNode, context: string, snap: LhmSnapshot): void {
  const label = node.Text ?? '';
  const fullCtx = context ? `${context} / ${label}` : label;
  const lowerCtx = fullCtx.toLowerCase();
  const lowerLabel = label.toLowerCase();

  if (typeof node.Value === 'string') {
    const num = parseSensorNum(node.Value);
    if (num !== null) {
      if (node.Value.includes('°C')) {
        if (
          (lowerCtx.includes('ryzen') || lowerCtx.includes('amd') || lowerCtx.includes('cpu')) &&
          (lowerLabel.includes('tctl/tdie') || lowerLabel.includes('package') || lowerLabel.includes('core (tctl')) &&
          snap.cpuTempC === null
        ) {
          snap.cpuTempC = Math.round(num * 10) / 10;
        } else if (
          (lowerCtx.includes('nvme') || lowerCtx.includes('wd pc') || lowerCtx.includes('ssd')) &&
          lowerLabel.includes('temperature') &&
          snap.nvmeTempC === null
        ) {
          snap.nvmeTempC = Math.round(num * 10) / 10;
        } else if (
          (lowerCtx.includes('dimm') || lowerCtx.includes('memory')) &&
          lowerLabel.includes('temperature')
        ) {
          snap.ramTempsC.push(Math.round(num * 10) / 10);
        }
      } else if (node.Value.includes('W')) {
        if (
          (lowerCtx.includes('ryzen') || lowerCtx.includes('cpu')) &&
          lowerLabel.includes('package') &&
          snap.cpuWatts === null
        ) {
          snap.cpuWatts = Math.round(num * 10) / 10;
        }
      } else if (node.Value.toUpperCase().includes('RPM')) {
        if (lowerLabel.includes('fan') && num >= 0) {
          snap.fanRpms.push({ label, rpm: Math.round(num) });
        }
      }
    }
  }

  if (Array.isArray(node.Children)) {
    for (const child of node.Children) {
      walkNode(child, fullCtx, snap);
    }
  }
}

export class LhmPoller {
  private online = false;
  private lastAttemptMs = 0;
  private lastSnapshot: LhmSnapshot = { ...EMPTY_SNAPSHOT, fanRpms: [], ramTempsC: [] };

  public async poll(): Promise<LhmSnapshot> {
    const now = Date.now();
    const backoffMs = this.online ? 800 : 15000;
    if (now - this.lastAttemptMs < backoffMs) {
      return this.lastSnapshot;
    }
    this.lastAttemptMs = now;

    try {
      const resp = await fetch('http://127.0.0.1:8085/data.json', {
        signal: AbortSignal.timeout(350),
      });
      if (!resp.ok) throw new Error('offline');
      const json = (await resp.json()) as LhmNode;
      const snap: LhmSnapshot = {
        online: true,
        cpuTempC: null,
        cpuWatts: null,
        fanRpms: [],
        nvmeTempC: null,
        ramTempsC: [],
      };
      walkNode(json, '', snap);
      this.online = true;
      this.lastSnapshot = snap;
      return snap;
    } catch {
      this.online = false;
      this.lastSnapshot = { ...EMPTY_SNAPSHOT, fanRpms: [], ramTempsC: [] };
      return this.lastSnapshot;
    }
  }
}
