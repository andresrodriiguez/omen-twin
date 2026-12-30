import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type { NextFunction, Request, Response } from 'express';

const CONFIG_FILENAME = '.omen-twin-config.json';
const TOKEN_TTL_MS = 24 * 60 * 60 * 1000;

export function isLoopbackAddress(addr: string | undefined): boolean {
  if (!addr) return false;
  const clean = addr.trim().toLowerCase();
  return clean === '127.0.0.1' || clean === '::1' || clean === '::ffff:127.0.0.1';
}

export function isLoopbackRequest(req: Request): boolean {
  return isLoopbackAddress(req.socket.remoteAddress) || isLoopbackAddress(req.ip);
}

export class AuthManager {
  private configPath: string;
  private pin: string;
  private sessions = new Map<string, number>();

  constructor(configDir: string) {
    this.configPath = path.join(configDir, CONFIG_FILENAME);
    this.pin = this.loadOrCreatePin();
  }

  private loadOrCreatePin(): string {
    try {
      if (fs.existsSync(this.configPath)) {
        const parsed = JSON.parse(fs.readFileSync(this.configPath, 'utf8'));
        if (typeof parsed.pin === 'string' && /^\d{4}$/.test(parsed.pin)) {
          return parsed.pin;
        }
      }
    } catch {
      // Regenerate below
    }
    const pin = String(crypto.randomInt(1000, 10000));
    this.savePin(pin);
    return pin;
  }

  private savePin(pin: string): void {
    try {
      fs.writeFileSync(this.configPath, JSON.stringify({ pin }, null, 2), 'utf8');
    } catch {
      // Non-fatal in read-only environments
    }
  }

  public getPin(): string {
    return this.pin;
  }

  public setPin(newPin: string): { ok: true } | { ok: false; error: string } {
    if (!/^\d{4}$/.test(newPin)) {
      return { ok: false, error: 'El PIN debe tener exactamente 4 dígitos.' };
    }
    this.pin = newPin;
    this.sessions.clear();
    this.savePin(newPin);
    return { ok: true };
  }

  public verifyAndIssueToken(candidate: string): string | null {
    if (candidate.trim() !== this.pin) return null;
    const now = Date.now();
    for (const [tok, exp] of this.sessions) {
      if (exp <= now) this.sessions.delete(tok);
    }
    const token = crypto.randomBytes(24).toString('hex');
    this.sessions.set(token, now + TOKEN_TTL_MS);
    return token;
  }

  public isTokenValid(token: string | undefined): boolean {
    if (!token) return false;
    const exp = this.sessions.get(token.trim());
    return typeof exp === 'number' && exp > Date.now();
  }

  public extractToken(req: Request): string | undefined {
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      return authHeader.slice(7).trim();
    }
    if (typeof req.query.token === 'string' && req.query.token.trim()) {
      return req.query.token.trim();
    }
    return undefined;
  }

  public requirePinAuth = (req: Request, res: Response, next: NextFunction): void => {
    const token = this.extractToken(req);
    if (this.isTokenValid(token)) {
      next();
      return;
    }
    res.status(401).json({ error: 'PIN_REQUIRED' });
  };
}
