import assert from 'assert';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { AuthManager, isLoopbackAddress } from '../auth';
import { pickBestLanIp, isLanCandidate } from '../network';
import { normalizeZonesPayload, parseHexToRgb, RGB_PRESET_ZONES } from '../rgb';
import { RulesEngine } from '../rules';
import { filterBatteryRateWatts } from '../telemetry/collector';
import { HistoryStore, MAX_HISTORY_SAMPLES } from '../telemetry/history';
import { parseNvidiaLine } from '../telemetry/nvidia';
import type { TelemetryFrame } from '../types';

function makeFrame(ts: number, cpuPct: number, gpuTempC: number, downMbps = 2): TelemetryFrame {
  return {
    timestamp: ts,
    status: 'ok',
    sensorSource: 'standard',
    cpu: { totalPct: cpuPct, perfPct: 100, tempC: 46, tempSource: 'acpi', watts: null, threads: Array(16).fill(cpuPct) },
    gpu: {
      name: 'RTX 3050 Ti',
      active: gpuTempC > 55,
      tempC: gpuTempC,
      utilPct: 5,
      memUtilPct: 2,
      vramUsedMB: 90,
      vramTotalMB: 4096,
      powerW: 20,
      coreClockMHz: 1485,
      memClockMHz: 6000,
      source: 'nvidia-smi',
    },
    ram: { usedGB: 7, totalGB: 16, pct: 43.8, slots: [] },
    storage: { drive: 'C:', usedGB: 300, totalGB: 476, readMBs: 0.1, writeMBs: 0, activePct: 1, tempC: null },
    fans: [
      { name: 'Ventilador CPU', rpm: 1800, pct: 33, estimated: true },
      { name: 'Ventilador GPU', rpm: 1600, pct: 30, estimated: true },
    ],
    battery: {
      pct: 55,
      charging: false,
      discharging: true,
      acOnline: false,
      remainingWh: 40,
      fullChargeWh: 73,
      designWh: 73.4,
      healthPct: 99.5,
      voltageV: 11.3,
      dischargeW: null,
      estimatedMinutes: null,
    },
    network: { wifiSsid: 'Cudy-40F1-5G', wifiSignalPct: 88, wifiLinkMbps: 1200, downMbps, upMbps: 0.2, vpnActive: true, vpnName: 'ProtonVPN' },
    system: { brightnessPct: 50, volumePct: 80, muted: false, activeAppTitle: 'VS Code', activeProcessName: 'Code', uptimeSec: 120 },
    topProcesses: [],
  };
}

// 1. Ring buffer wrap-around + peak tracking
{
  const h = new HistoryStore();
  for (let i = 0; i < MAX_HISTORY_SAMPLES + 15; i++) {
    h.pushFrame(makeFrame(i, 10, i === 250 ? 84.5 : 41));
  }
  const samples = h.getSamples();
  assert.strictEqual(samples.length, MAX_HISTORY_SAMPLES);
  assert.strictEqual(samples[0].timestamp, 15);
  assert.strictEqual(samples[samples.length - 1].timestamp, MAX_HISTORY_SAMPLES + 14);
  assert.strictEqual(h.getPeaks().gpuTempMax, 84.5);
  h.resetPeaks();
  assert.strictEqual(h.getPeaks().gpuTempMax, 0);
}

// 2. nvidia-smi [N/A] parsing
{
  const parsed = parseNvidiaLine('NVIDIA GeForce RTX 3050 Ti Laptop GPU, 40, 0, 0, 0, 4096, [N/A], 1485, 780');
  assert(parsed !== null);
  assert.strictEqual(parsed.tempC, 40);
  assert.strictEqual(parsed.vramTotalMB, 4096);
  assert.strictEqual(parsed.powerW, null);
  assert.strictEqual(parsed.coreClockMHz, 1485);
  assert.strictEqual(parsed.active, false);
}

// 3. Battery sentinel filtering (-2147483648)
{
  assert.strictEqual(filterBatteryRateWatts(-2147483648), null);
  assert.strictEqual(filterBatteryRateWatts(0), null);
  assert.strictEqual(filterBatteryRateWatts(999999), null);
  assert.strictEqual(filterBatteryRateWatts(18450), 18.5);
}

// 4. LAN IP filtering (excludes ProtonVPN / WSL / link-local)
{
  const picked = pickBestLanIp([
    { name: 'ProtonVPN', address: '10.2.0.2' },
    { name: 'vEthernet (WSL)', address: '172.24.160.1' },
    { name: 'Loopback', address: '127.0.0.1' },
    { name: 'Wi-Fi', address: '192.168.10.153' },
  ]);
  assert.strictEqual(picked, '192.168.10.153');
  assert.strictEqual(isLanCandidate('Wi-Fi', '169.254.1.2'), false);
  assert.strictEqual(isLanCandidate('Tailscale', '100.64.0.1'), false);
  assert.strictEqual(isLoopbackAddress('::ffff:127.0.0.1'), true);
  assert.strictEqual(isLoopbackAddress('192.168.10.153'), false);
}

// 5. Smart Idle rule progression, spike reset & trigger
{
  const rules = new RulesEngine();
  rules.apply({ type: 'set_idle', action: 'sleep', maxNetMBs: 1.0, maxCpuPct: 10, durationMin: 1 });
  for (let i = 0; i < 5; i++) {
    assert.strictEqual(rules.evaluate(makeFrame(i, 5, 40, 2)).length, 0);
  }
  assert.strictEqual(rules.getState().idle.idleElapsedSec, 5);
  assert.strictEqual(rules.evaluate(makeFrame(6, 5, 40, 40)).length, 0);
  assert.strictEqual(rules.getState().idle.idleElapsedSec, 0);
  for (let i = 0; i < 59; i++) {
    assert.strictEqual(rules.evaluate(makeFrame(10 + i, 4, 40, 1)).length, 0);
  }
  const fired = rules.evaluate(makeFrame(99, 4, 40, 1));
  assert.strictEqual(fired.length, 1);
  assert.strictEqual(fired[0].action, 'sleep');
  assert.strictEqual(rules.getState().idle.enabled, false);
}

// 6. Auth PIN verification, rejection & token revocation on PIN change
{
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'omen-twin-auth-'));
  try {
    const auth = new AuthManager(tmp);
    const pin = auth.getPin();
    assert.match(pin, /^\d{4}$/);
    const wrong = pin === '0000' ? '9999' : '0000';
    assert.strictEqual(auth.verifyAndIssueToken(wrong), null);
    const token = auth.verifyAndIssueToken(pin);
    assert(token !== null);
    assert.strictEqual(auth.isTokenValid(token), true);
    assert.strictEqual(auth.setPin('4821').ok, true);
    assert.strictEqual(auth.isTokenValid(token), false);
    assert(auth.verifyAndIssueToken('4821') !== null);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}

// 7. HP OMEN 4-zone RGB payload validation
{
  assert.deepStrictEqual(parseHexToRgb('#38BDF8'), [56, 189, 248]);
  assert.strictEqual(parseHexToRgb('invalid'), null);
  assert.deepStrictEqual(
    normalizeZonesPayload(RGB_PRESET_ZONES.spectrum),
    [
      [56, 189, 248],
      [129, 140, 248],
      [192, 132, 252],
      [236, 72, 153],
    ],
  );
  assert.deepStrictEqual(
    normalizeZonesPayload([
      [300, -10, 128.4],
      '#00ff00',
      [0, 0, 255],
      '#ffffff',
    ]),
    [
      [255, 0, 128],
      [0, 255, 0],
      [0, 0, 255],
      [255, 255, 255],
    ],
  );
  assert.strictEqual(normalizeZonesPayload(['#fff', '#000', '#111']), null);
}

console.log('ALL 7 BACKEND UNIT TEST SUITES PASSED');
