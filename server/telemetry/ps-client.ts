import { spawn, ChildProcessWithoutNullStreams } from 'child_process';
import fs from 'fs';
import path from 'path';
import readline from 'readline';

interface PendingRequest {
  resolve: (value: any) => void;
  reject: (err: Error) => void;
  timer: NodeJS.Timeout;
}

export class PsWorkerClient {
  private child: ChildProcessWithoutNullStreams | null = null;
  private rl: readline.Interface | null = null;
  private pending = new Map<string, PendingRequest>();
  private nextId = 1;
  private disposed = false;
  private scriptPath: string;

  constructor() {
    const candidates = [
      path.join(process.cwd(), 'server', 'telemetry', 'ps-worker.ps1'),
      path.join(__dirname, 'ps-worker.ps1'),
    ];
    this.scriptPath = candidates.find((p) => fs.existsSync(p)) ?? candidates[0];
  }

  private ensureStarted(): void {
    if (this.disposed || (this.child && !this.child.killed && this.child.exitCode === null)) {
      return;
    }

    const child = spawn(
      'powershell.exe',
      ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', this.scriptPath],
      {
        stdio: ['pipe', 'pipe', 'pipe'],
        windowsHide: true,
      },
    );

    const rl = readline.createInterface({ input: child.stdout });
    rl.on('line', (line) => {
      const trimmed = line.trim();
      if (!trimmed.startsWith('{')) return;
      try {
        const msg = JSON.parse(trimmed);
        const key = String(msg.id ?? '');
        const entry = this.pending.get(key);
        if (entry) {
          clearTimeout(entry.timer);
          this.pending.delete(key);
          entry.resolve(msg);
        }
      } catch {
        // Ignore non-JSON noise lines
      }
    });

    child.stderr.on('data', () => {
      // Suppress transient PowerShell stderr warnings
    });

    child.on('exit', () => {
      for (const [, entry] of this.pending) {
        clearTimeout(entry.timer);
        entry.reject(new Error('PS worker exited'));
      }
      this.pending.clear();
      this.rl?.close();
      this.rl = null;
      this.child = null;
    });

    this.child = child;
    this.rl = rl;
  }

  public send<T = any>(payload: Record<string, unknown>, timeoutMs = 8000): Promise<T> {
    if (this.disposed) {
      return Promise.reject(new Error('PS worker disposed'));
    }
    this.ensureStarted();
    const child = this.child;
    if (!child) {
      return Promise.reject(new Error('Could not start PowerShell worker'));
    }

    const id = String(this.nextId++);
    return new Promise<T>((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error(`PS worker timeout (${String(payload.cmd)})`));
      }, timeoutMs);

      this.pending.set(id, { resolve, reject, timer });
      try {
        child.stdin.write(`${JSON.stringify({ id, ...payload })}\n`, 'utf8');
      } catch (err) {
        clearTimeout(timer);
        this.pending.delete(id);
        reject(err instanceof Error ? err : new Error(String(err)));
      }
    });
  }

  public dispose(): void {
    this.disposed = true;
    for (const [, entry] of this.pending) {
      clearTimeout(entry.timer);
      entry.reject(new Error('PS worker disposed'));
    }
    this.pending.clear();
    try {
      this.rl?.close();
      this.child?.kill();
    } catch {
      // Ignore cleanup errors
    }
    this.child = null;
  }
}
