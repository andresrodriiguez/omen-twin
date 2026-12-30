import { create } from 'zustand';
import type {
  AlertEvent,
  HistorySample,
  InfoResponse,
  SessionPeaks,
  SmartRuleState,
  TelemetryFrame,
} from '../types/telemetry';

export type VisualMode = 'luces' | 'calor' | 'rayosx' | 'explosion';
export type RgbPreset = 'spectrum' | 'cyber' | 'crimson' | 'thermal';
export type MonitorTab = 'overview' | 'cpu' | 'gpu' | 'thermal' | 'controls';
export type PartId = 'overview' | 'cpu' | 'gpu' | 'ram' | 'ssd' | 'fans' | 'battery' | 'screen' | 'controls';

export interface AlertConfig {
  enabled: boolean;
  gpuTempMax: number;
  cpuTempMax: number;
  batteryLowPct: number;
  batteryHighPct: number;
}

const DEFAULT_ALERT_CONFIG: AlertConfig = {
  enabled: true,
  gpuTempMax: 85,
  cpuTempMax: 90,
  batteryLowPct: 15,
  batteryHighPct: 80,
};

function loadAlertConfig(): AlertConfig {
  try {
    const raw = localStorage.getItem('omen-twin-alerts');
    if (raw) return { ...DEFAULT_ALERT_CONFIG, ...JSON.parse(raw) };
  } catch {}
  return DEFAULT_ALERT_CONFIG;
}

function loadSessionToken(): string | null {
  try {
    return sessionStorage.getItem('omen-twin-token');
  } catch {
    return null;
  }
}

export interface PendingAction {
  label: string;
  run: (token: string) => Promise<void>;
}

export interface ConfirmRequest {
  title: string;
  description: string;
  confirmLabel: string;
  danger?: boolean;
  onConfirm: () => Promise<void> | void;
}

interface MonitorState {
  info: InfoResponse | null;
  liveFrame: TelemetryFrame | null;
  history: HistorySample[];
  peaks: SessionPeaks | null;
  rules: SmartRuleState;
  connected: boolean;

  visualMode: VisualMode;
  explodeAmount: number;
  rgbPreset: RgbPreset;
  customRgbZones: [string, string, string, string];
  activeTab: MonitorTab;
  focusedPart: PartId;
  cameraResetNonce: number;
  lidOpen: boolean;
  gyroEnabled: boolean;

  replayMode: boolean;
  replayOpen: boolean;
  replayIndex: number;
  replayPlaying: boolean;
  replaySpeed: 1 | 5 | 15;

  screenPreviewEnabled: boolean;
  screenTextureUrl: string | null;
  screenLightboxOpen: boolean;

  authToken: string | null;
  pinModalOpen: boolean;
  pinError: string | null;
  pendingAction: PendingAction | null;

  qrModalOpen: boolean;
  lhmGuideOpen: boolean;
  confirmRequest: ConfirmRequest | null;
  toast: { id: number; message: string; tone: 'info' | 'warn' | 'error' } | null;

  alertConfig: AlertConfig;
  activeAlerts: AlertEvent[];

  setInfo: (info: InfoResponse) => void;
  setConnected: (connected: boolean) => void;
  ingestTelemetry: (frame: TelemetryFrame, peaks: SessionPeaks, rules: SmartRuleState, alerts: AlertEvent[]) => void;
  setHistoryBootstrap: (samples: HistorySample[], peaks: SessionPeaks, rules: SmartRuleState) => void;
  setPeaks: (peaks: SessionPeaks) => void;
  setRules: (rules: SmartRuleState) => void;

  setVisualMode: (mode: VisualMode) => void;
  setExplodeAmount: (val: number) => void;
  setRgbPreset: (preset: RgbPreset) => void;
  setCustomRgbZones: (zones: [string, string, string, string]) => void;
  setActiveTab: (tab: MonitorTab) => void;
  focusComponent: (part: PartId, switchTab?: MonitorTab) => void;
  resetCamera: () => void;
  toggleLid: () => void;
  setGyroEnabled: (enabled: boolean) => void;

  setReplayOpen: (open: boolean) => void;
  setReplayMode: (on: boolean) => void;
  setReplayIndex: (idx: number) => void;
  setReplayPlaying: (playing: boolean) => void;
  setReplaySpeed: (speed: 1 | 5 | 15) => void;
  exitReplay: () => void;

  setScreenPreviewEnabled: (enabled: boolean) => void;
  setScreenTextureUrl: (url: string | null) => void;
  setScreenLightboxOpen: (open: boolean) => void;

  setAuthToken: (token: string | null) => void;
  openPinModal: (pending?: PendingAction) => void;
  closePinModal: () => void;
  setPinError: (err: string | null) => void;

  setQrModalOpen: (open: boolean) => void;
  setLhmGuideOpen: (open: boolean) => void;
  setConfirmRequest: (req: ConfirmRequest | null) => void;
  showToast: (message: string, tone?: 'info' | 'warn' | 'error') => void;
  clearToast: () => void;

  updateAlertConfig: (partial: Partial<AlertConfig>) => void;
  pushAlert: (alert: AlertEvent) => void;
  dismissAlert: (id: string) => void;
}

const DEFAULT_RULES: SmartRuleState = {
  countdown: { enabled: false, action: 'sleep', endsAt: null, remainingSec: 0 },
  idle: { enabled: false, action: 'sleep', maxNetMBs: 1.0, maxCpuPct: 12, durationMin: 3, idleElapsedSec: 0, triggered: false },
};

const TAB_TO_PART: Record<MonitorTab, PartId> = {
  overview: 'overview',
  cpu: 'cpu',
  gpu: 'gpu',
  thermal: 'fans',
  controls: 'screen',
};

export const useMonitorStore = create<MonitorState>((set, get) => ({
  info: null,
  liveFrame: null,
  history: [],
  peaks: null,
  rules: DEFAULT_RULES,
  connected: false,

  visualMode: 'luces',
  explodeAmount: 0,
  rgbPreset: 'spectrum',
  customRgbZones: ['#38BDF8', '#818CF8', '#C084FC', '#EC4899'],
  activeTab: 'overview',
  focusedPart: 'overview',
  cameraResetNonce: 0,
  lidOpen: true,
  gyroEnabled: false,

  replayMode: false,
  replayOpen: false,
  replayIndex: 0,
  replayPlaying: false,
  replaySpeed: 5,

  screenPreviewEnabled: false,
  screenTextureUrl: null,
  screenLightboxOpen: false,

  authToken: loadSessionToken(),
  pinModalOpen: false,
  pinError: null,
  pendingAction: null,

  qrModalOpen: false,
  lhmGuideOpen: false,
  confirmRequest: null,
  toast: null,

  alertConfig: loadAlertConfig(),
  activeAlerts: [],

  setInfo: (info) => set({ info }),
  setConnected: (connected) => set({ connected }),
  setHistoryBootstrap: (history, peaks, rules) =>
    set({
      history,
      peaks,
      rules,
      replayIndex: Math.max(0, history.length - 1),
    }),
  setPeaks: (peaks) => set({ peaks }),
  setRules: (rules) => set({ rules }),

  ingestTelemetry: (frame, peaks, rules, alerts) =>
    set((s) => {
      const sample: HistorySample = {
        timestamp: frame.timestamp,
        cpuPct: frame.cpu.totalPct,
        cpuTempC: frame.cpu.tempC,
        gpuTempC: frame.gpu.tempC,
        gpuPct: frame.gpu.utilPct,
        gpuWatts: frame.gpu.powerW ?? 0,
        ramPct: frame.ram.pct,
        fanLeftPct: frame.fans[0]?.pct ?? 0,
        fanRightPct: frame.fans[1]?.pct ?? frame.fans[0]?.pct ?? 0,
        batteryPct: frame.battery.pct,
        downMbps: frame.network.downMbps,
        upMbps: frame.network.upMbps,
        activeApp: frame.system.activeProcessName,
      };
      const nextHistory = s.history.length >= 3600 ? [...s.history.slice(1), sample] : [...s.history, sample];
      return {
        liveFrame: frame,
        peaks,
        rules,
        history: nextHistory,
        replayIndex: s.replayMode ? s.replayIndex : nextHistory.length - 1,
        activeAlerts: alerts.length > 0 ? [...alerts, ...s.activeAlerts].slice(0, 6) : s.activeAlerts,
      };
    }),

  setVisualMode: (mode) => {
    document.documentElement.setAttribute('data-mode', mode);
    set((s) => ({
      visualMode: mode,
      explodeAmount: mode === 'explosion' ? (s.explodeAmount < 0.25 ? 0.85 : s.explodeAmount) : 0,
    }));
  },
  setExplodeAmount: (val) => set({ explodeAmount: Math.max(0, Math.min(1, val)) }),
  setRgbPreset: (rgbPreset) => {
    const map: Record<RgbPreset, [string, string, string, string]> = {
      spectrum: ['#38BDF8', '#818CF8', '#C084FC', '#EC4899'],
      cyber: ['#06B6D4', '#22D3EE', '#3B82F6', '#60A5FA'],
      crimson: ['#EF4444', '#F43F5E', '#EC4899', '#F97316'],
      thermal: ['#7E22CE', '#EC4899', '#F97316', '#FEF08A'],
    };
    set({ rgbPreset, customRgbZones: map[rgbPreset] });
  },
  setCustomRgbZones: (customRgbZones) => set({ customRgbZones }),
  setActiveTab: (tab) => set({ activeTab: tab, focusedPart: TAB_TO_PART[tab] }),
  focusComponent: (part, switchTab) =>
    set((s) => ({
      focusedPart: part,
      activeTab: switchTab ?? s.activeTab,
    })),
  resetCamera: () => set((s) => ({ focusedPart: 'overview', cameraResetNonce: s.cameraResetNonce + 1 })),
  toggleLid: () => set((s) => ({ lidOpen: !s.lidOpen })),
  setGyroEnabled: (gyroEnabled) => set({ gyroEnabled }),

  setReplayOpen: (open) =>
    set((s) => ({
      replayOpen: open,
      replayMode: open ? s.replayMode : false,
      replayPlaying: open ? s.replayPlaying : false,
    })),
  setReplayMode: (replayMode) => set({ replayMode }),
  setReplayIndex: (idx) =>
    set((s) => ({
      replayIndex: Math.max(0, Math.min(Math.max(0, s.history.length - 1), idx)),
      replayMode: true,
    })),
  setReplayPlaying: (replayPlaying) => set({ replayPlaying }),
  setReplaySpeed: (replaySpeed) => set({ replaySpeed }),
  exitReplay: () =>
    set((s) => ({
      replayMode: false,
      replayPlaying: false,
      replayIndex: Math.max(0, s.history.length - 1),
    })),

  setScreenPreviewEnabled: (screenPreviewEnabled) => set({ screenPreviewEnabled }),
  setScreenTextureUrl: (url) => {
    const prev = get().screenTextureUrl;
    if (prev && prev !== url) URL.revokeObjectURL(prev);
    set({ screenTextureUrl: url });
  },
  setScreenLightboxOpen: (screenLightboxOpen) => set({ screenLightboxOpen }),

  setAuthToken: (token) => {
    try {
      if (token) sessionStorage.setItem('omen-twin-token', token);
      else sessionStorage.removeItem('omen-twin-token');
    } catch {}
    set({ authToken: token, pinError: null });
  },
  openPinModal: (pending) => set({ pinModalOpen: true, pinError: null, pendingAction: pending ?? null }),
  closePinModal: () => set({ pinModalOpen: false, pinError: null, pendingAction: null }),
  setPinError: (pinError) => set({ pinError }),

  setQrModalOpen: (qrModalOpen) => set({ qrModalOpen }),
  setLhmGuideOpen: (lhmGuideOpen) => set({ lhmGuideOpen }),
  setConfirmRequest: (confirmRequest) => set({ confirmRequest }),
  showToast: (message, tone = 'info') => {
    const id = Date.now();
    set({ toast: { id, message, tone } });
    setTimeout(() => {
      if (get().toast?.id === id) set({ toast: null });
    }, 3600);
  },
  clearToast: () => set({ toast: null }),

  updateAlertConfig: (partial) =>
    set((s) => {
      const next = { ...s.alertConfig, ...partial };
      try {
        localStorage.setItem('omen-twin-alerts', JSON.stringify(next));
      } catch {}
      return { alertConfig: next };
    }),
  pushAlert: (alert) =>
    set((s) => ({
      activeAlerts: [alert, ...s.activeAlerts.filter((a) => a.kind !== alert.kind)].slice(0, 6),
    })),
  dismissAlert: (id) =>
    set((s) => ({
      activeAlerts: s.activeAlerts.filter((a) => a.id !== id),
    })),
}));

/** Returns either the currently replayed historical sample projected into TelemetryFrame shape or the live frame. */
export function selectActiveFrame(s: MonitorState): TelemetryFrame | null {
  if (!s.liveFrame) return null;
  if (!s.replayMode || s.history.length === 0) return s.liveFrame;
  const sample = s.history[Math.min(s.replayIndex, s.history.length - 1)];
  if (!sample) return s.liveFrame;

  const status: TelemetryFrame['status'] =
    sample.gpuTempC >= 84 || sample.cpuTempC >= 90 ? 'hot' : sample.gpuPct > 3 || sample.cpuPct >= 55 ? 'busy' : 'ok';

  return {
    ...s.liveFrame,
    timestamp: sample.timestamp,
    status,
    cpu: {
      ...s.liveFrame.cpu,
      totalPct: sample.cpuPct,
      tempC: sample.cpuTempC,
      threads: s.liveFrame.cpu.threads.map((_, idx) =>
        Math.max(0, Math.min(100, sample.cpuPct + Math.sin(idx * 1.4 + sample.timestamp * 0.01) * 14)),
      ),
    },
    gpu: {
      ...s.liveFrame.gpu,
      tempC: sample.gpuTempC,
      utilPct: sample.gpuPct,
      powerW: sample.gpuWatts || s.liveFrame.gpu.powerW,
      active: sample.gpuPct > 3 || sample.gpuWatts > 18,
    },
    ram: {
      ...s.liveFrame.ram,
      pct: sample.ramPct,
      usedGB: Math.round(((s.liveFrame.ram.totalGB * sample.ramPct) / 100) * 10) / 10,
    },
    fans: [
      {
        name: s.liveFrame.fans[0]?.name ?? 'Ventilador CPU',
        pct: sample.fanLeftPct,
        rpm: Math.round((sample.fanLeftPct / 100) * 5400),
        estimated: s.liveFrame.fans[0]?.estimated ?? true,
      },
      {
        name: s.liveFrame.fans[1]?.name ?? 'Ventilador GPU',
        pct: sample.fanRightPct,
        rpm: Math.round((sample.fanRightPct / 100) * 5400),
        estimated: s.liveFrame.fans[1]?.estimated ?? true,
      },
    ],
    battery: {
      ...s.liveFrame.battery,
      pct: sample.batteryPct,
    },
    network: {
      ...s.liveFrame.network,
      downMbps: sample.downMbps,
      upMbps: sample.upMbps,
    },
    system: {
      ...s.liveFrame.system,
      activeProcessName: sample.activeApp || s.liveFrame.system.activeProcessName,
    },
  };
}
