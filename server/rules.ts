import type { PowerRuleAction, SmartRuleState, TelemetryFrame } from './types';

export type RuleCommand =
  | { type: 'set_countdown'; action: PowerRuleAction; minutes: number }
  | { type: 'cancel_countdown' }
  | {
      type: 'set_idle';
      action: PowerRuleAction;
      maxNetMBs: number;
      maxCpuPct: number;
      durationMin: number;
    }
  | { type: 'cancel_idle' }
  | { type: 'cancel_all' };

export interface TriggeredRule {
  action: PowerRuleAction;
  reason: string;
}

const VALID_ACTIONS = new Set<string>(['screen_off', 'sleep', 'shutdown']);

export class RulesEngine {
  private state: SmartRuleState = {
    countdown: {
      enabled: false,
      action: 'sleep',
      endsAt: null,
      remainingSec: 0,
    },
    idle: {
      enabled: false,
      action: 'sleep',
      maxNetMBs: 1.0,
      maxCpuPct: 12,
      durationMin: 3,
      idleElapsedSec: 0,
      triggered: false,
    },
  };

  public getState(): SmartRuleState {
    return {
      countdown: { ...this.state.countdown },
      idle: { ...this.state.idle },
    };
  }

  public apply(cmd: RuleCommand): { ok: true; rules: SmartRuleState } | { ok: false; error: string } {
    switch (cmd.type) {
      case 'set_countdown': {
        if (!VALID_ACTIONS.has(cmd.action)) {
          return { ok: false, error: 'Acción inválida. Usa screen_off, sleep o shutdown.' };
        }
        const mins = Math.max(1, Math.min(720, Math.round(Number(cmd.minutes) || 30)));
        const secs = mins * 60;
        this.state.countdown = {
          enabled: true,
          action: cmd.action,
          endsAt: Date.now() + secs * 1000,
          remainingSec: secs,
        };
        return { ok: true, rules: this.getState() };
      }
      case 'cancel_countdown':
        this.state.countdown.enabled = false;
        this.state.countdown.endsAt = null;
        this.state.countdown.remainingSec = 0;
        return { ok: true, rules: this.getState() };
      case 'set_idle': {
        if (!VALID_ACTIONS.has(cmd.action)) {
          return { ok: false, error: 'Acción inválida. Usa screen_off, sleep o shutdown.' };
        }
        this.state.idle = {
          enabled: true,
          action: cmd.action,
          maxNetMBs: Math.max(0.1, Math.min(200, Number(cmd.maxNetMBs) || 1.0)),
          maxCpuPct: Math.max(1, Math.min(95, Number(cmd.maxCpuPct) || 12)),
          durationMin: Math.max(1, Math.min(120, Math.round(Number(cmd.durationMin) || 3))),
          idleElapsedSec: 0,
          triggered: false,
        };
        return { ok: true, rules: this.getState() };
      }
      case 'cancel_idle':
        this.state.idle.enabled = false;
        this.state.idle.idleElapsedSec = 0;
        this.state.idle.triggered = false;
        return { ok: true, rules: this.getState() };
      case 'cancel_all':
        this.state.countdown.enabled = false;
        this.state.countdown.endsAt = null;
        this.state.countdown.remainingSec = 0;
        this.state.idle.enabled = false;
        this.state.idle.idleElapsedSec = 0;
        this.state.idle.triggered = false;
        return { ok: true, rules: this.getState() };
      default:
        return { ok: false, error: 'Comando de regla no reconocido.' };
    }
  }

  public evaluate(frame: TelemetryFrame): TriggeredRule[] {
    const triggered: TriggeredRule[] = [];
    const now = Date.now();

    if (this.state.countdown.enabled && this.state.countdown.endsAt !== null) {
      if (now >= this.state.countdown.endsAt) {
        const action = this.state.countdown.action;
        this.state.countdown.enabled = false;
        this.state.countdown.endsAt = null;
        this.state.countdown.remainingSec = 0;
        triggered.push({ action, reason: 'Temporizador completado' });
      } else {
        this.state.countdown.remainingSec = Math.max(0, Math.round((this.state.countdown.endsAt - now) / 1000));
      }
    }

    if (this.state.idle.enabled && !this.state.idle.triggered) {
      const totalNetMBs = (frame.network.downMbps + frame.network.upMbps) / 8;
      if (totalNetMBs <= this.state.idle.maxNetMBs && frame.cpu.totalPct <= this.state.idle.maxCpuPct) {
        this.state.idle.idleElapsedSec += 1;
        if (this.state.idle.idleElapsedSec >= this.state.idle.durationMin * 60) {
          this.state.idle.triggered = true;
          this.state.idle.enabled = false;
          triggered.push({
            action: this.state.idle.action,
            reason: `Red < ${this.state.idle.maxNetMBs.toFixed(1)} MB/s y CPU < ${Math.round(this.state.idle.maxCpuPct)}% durante ${this.state.idle.durationMin} min`,
          });
        }
      } else {
        this.state.idle.idleElapsedSec = 0;
      }
    }

    return triggered;
  }
}
