import http from 'http';
import fs from 'fs';
import path from 'path';
import express from 'express';
import { WebSocketServer, WebSocket } from 'ws';
import { AuthManager, isLoopbackRequest } from './auth';
import { detectLanIp, generateQrDataUrl } from './network';
import { normalizeZonesPayload } from './rgb';
import { TelemetryCollector } from './telemetry/collector';
import type { InfoResponse, WsPayload } from './types';

const PORT = Number(process.env.PORT) || 4789;
const ROOT_DIR = process.cwd();
const DIST_DIR = process.env.FRONTEND_DIST
  ? path.resolve(process.env.FRONTEND_DIST)
  : path.join(ROOT_DIR, 'dist');

async function bootstrap(): Promise<void> {
  const lanIp = detectLanIp();
  const lanUrl = `http://${lanIp}:${PORT}`;
  const localUrl = `http://localhost:${PORT}`;
  const qrDataUrl = await generateQrDataUrl(lanUrl);

  const auth = new AuthManager(ROOT_DIR);
  const collector = new TelemetryCollector(lanIp, PORT);
  await collector.start();

  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/info', (req, res) => {
    const latest = collector.getLatestFrame();
    const payload: InfoResponse = {
      hardware: collector.getHardware(),
      localUrl,
      lanUrl,
      qrDataUrl,
      sensorSource: latest?.sensorSource ?? 'standard',
      authRequired: true,
      rgbHardware: collector.getRgbHardware(),
      ...(isLoopbackRequest(req) ? { pin: auth.getPin() } : {}),
    };
    res.json(payload);
  });

  app.get('/api/history', (_req, res) => {
    res.json({
      samples: collector.history.getSamples(),
      peaks: collector.history.getPeaks(),
      rules: collector.rules.getState(),
    });
  });

  app.post('/api/history/reset-peaks', (_req, res) => {
    res.json({ peaks: collector.history.resetPeaks() });
  });

  app.post('/api/auth/verify', (req, res) => {
    const pin = typeof req.body?.pin === 'string' ? req.body.pin : '';
    const token = auth.verifyAndIssueToken(pin);
    if (!token) {
      res.status(401).json({ error: 'INVALID_PIN', message: 'PIN incorrecto.' });
      return;
    }
    res.json({ token });
  });

  app.post('/api/auth/pin', (req, res) => {
    if (!isLoopbackRequest(req) && !auth.isTokenValid(auth.extractToken(req))) {
      res.status(401).json({ error: 'PIN_REQUIRED' });
      return;
    }
    const result = auth.setPin(typeof req.body?.pin === 'string' ? req.body.pin : '');
    if (!result.ok) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.json({ ok: true });
  });

  app.get('/api/screen', auth.requirePinAuth, async (_req, res) => {
    try {
      const resp = await collector.ps.send({ cmd: 'capture_screen' }, 8000);
      if (!resp?.ok || !resp.jpegBase64) {
        res.status(500).json({ error: resp?.error || 'No se pudo capturar la pantalla.' });
        return;
      }
      const buf = Buffer.from(resp.jpegBase64, 'base64');
      res.setHeader('Content-Type', 'image/jpeg');
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
      res.send(buf);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Error de captura' });
    }
  });

  app.post('/api/action/brightness', auth.requirePinAuth, async (req, res) => {
    const value = Math.max(0, Math.min(100, Math.round(Number(req.body?.value) ?? 50)));
    try {
      const resp = await collector.ps.send({ cmd: 'set_brightness', value }, 6000);
      if (!resp?.ok) {
        res.status(500).json({ error: resp?.error || 'Error ajustando brillo.' });
        return;
      }
      res.json({ ok: true, value });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Error' });
    }
  });

  app.post('/api/action/volume', auth.requirePinAuth, async (req, res) => {
    const value = Math.max(0, Math.min(100, Math.round(Number(req.body?.value) ?? 50)));
    try {
      const resp = await collector.ps.send({ cmd: 'set_volume', value }, 5000);
      if (!resp?.ok) {
        res.status(500).json({ error: resp?.error || 'Error ajustando volumen.' });
        return;
      }
      res.json({ ok: true, value });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Error' });
    }
  });

  app.post('/api/action/mute', auth.requirePinAuth, async (req, res) => {
    const muted = Boolean(req.body?.muted);
    try {
      const resp = await collector.ps.send({ cmd: 'set_mute', value: muted }, 5000);
      if (!resp?.ok) {
        res.status(500).json({ error: resp?.error || 'Error cambiando silencio.' });
        return;
      }
      res.json({ ok: true, muted });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Error' });
    }
  });

  app.post('/api/action/keyboard-rgb', auth.requirePinAuth, async (req, res) => {
    const zones = normalizeZonesPayload(req.body?.zones);
    if (!zones) {
      res.status(400).json({ error: 'Se requieren 4 zonas RGB válidas (#RRGGBB o [r,g,b]).' });
      return;
    }
    try {
      const resp = await collector.ps.send({ cmd: 'set_keyboard_rgb', zones }, 6000);
      if (!resp?.ok) {
        if (resp?.requiresAdmin) {
          res.json({
            ok: false,
            appliedToHardware: false,
            requiresAdmin: true,
            message: resp.error,
          });
          return;
        }
        res.status(500).json({ error: resp?.error || 'No se pudo actualizar el teclado RGB.' });
        return;
      }
      res.json({ ok: true, appliedToHardware: true, zones });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Error' });
    }
  });

  app.post('/api/action/power', auth.requirePinAuth, async (req, res) => {
    const action = typeof req.body?.action === 'string' ? req.body.action : '';
    const allowed = new Set(['screen_off', 'lock', 'sleep', 'restart', 'shutdown', 'cancel_shutdown']);
    if (!allowed.has(action)) {
      res.status(400).json({ error: 'Acción de energía no válida.' });
      return;
    }
    try {
      const resp = await collector.ps.send({ cmd: 'power', action }, 6000);
      if (!resp?.ok) {
        res.status(500).json({ error: resp?.error || 'No se pudo ejecutar la acción.' });
        return;
      }
      res.json({ ok: true, action });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Error' });
    }
  });

  app.post('/api/action/kill', auth.requirePinAuth, async (req, res) => {
    const pid = Math.round(Number(req.body?.pid));
    if (!Number.isFinite(pid) || pid <= 4) {
      res.status(400).json({ error: 'PID inválido.' });
      return;
    }
    try {
      const resp = await collector.ps.send({ cmd: 'kill_process', pid, selfPid: process.pid }, 6000);
      if (!resp?.ok) {
        res.status(403).json({ error: resp?.error || 'No se pudo cerrar el proceso.' });
        return;
      }
      res.json({ ok: true, pid });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Error' });
    }
  });

  app.post('/api/rules', auth.requirePinAuth, (req, res) => {
    const result = collector.rules.apply(req.body ?? {});
    if (!result.ok) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.json({ ok: true, rules: result.rules });
  });

  // Static PWA hosting + SPA fallback (Express 4 & 5 safe middleware)
  if (fs.existsSync(DIST_DIR)) {
    app.use(express.static(DIST_DIR));
    app.use((req, res, next) => {
      if (req.method === 'GET' && !req.path.startsWith('/api') && !req.path.startsWith('/ws')) {
        res.sendFile(path.join(DIST_DIR, 'index.html'));
        return;
      }
      next();
    });
  } else {
    app.use((req, res, next) => {
      if (req.method === 'GET' && req.path === '/') {
        res.type('html').send('<h1>OMEN Twin Server activo</h1><p>Ejecuta <code>pnpm build:client</code> para servir la UI.</p>');
        return;
      }
      next();
    });
  }

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws) => {
    const latest = collector.getLatestFrame();
    if (latest) {
      const initial: WsPayload = {
        type: 'telemetry',
        frame: latest,
        peaks: collector.history.getPeaks(),
        rules: collector.rules.getState(),
        alerts: [],
      };
      ws.send(JSON.stringify(initial));
    }
  });

  collector.onFrame((frame, peaks, rules, alerts) => {
    if (wss.clients.size === 0) return;
    const msg = JSON.stringify({ type: 'telemetry', frame, peaks, rules, alerts } satisfies WsPayload);
    for (const client of wss.clients) {
      if (client.readyState === WebSocket.OPEN) {
        client.send(msg);
      }
    }
  });

  server.listen(PORT, '0.0.0.0', () => {
    console.log('');
    console.log('==============================================');
    console.log('  OMEN Twin — Real-Time 3D Monitor Server');
    console.log('==============================================');
    console.log(`  PC Local:    ${localUrl}`);
    console.log(`  Móvil Wi-Fi: ${lanUrl}`);
    console.log(`  PIN 4-díg.:  ${auth.getPin()}`);
    console.log(`  Static Dir:  ${DIST_DIR}`);
    console.log('==============================================');
    console.log('');
  });

  const shutdown = () => {
    collector.dispose();
    wss.close();
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(0), 2000).unref();
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

bootstrap().catch((err) => {
  console.error('[omen-twin] fatal startup error:', err);
  process.exit(1);
});
