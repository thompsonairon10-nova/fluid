import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { resolveNodeBinary, workerEnv } from './node-bin.mjs';

const base = dirname(fileURLToPath(import.meta.url));
const workerPath = join(base, 'powers-worker.mjs');

function sessionFile() {
  const root = process.env.NOVA_FLUID_SESSION_DIR || join(homedir(), 'Library', 'Application Support', 'powers-liquid-electron');
  try { mkdirSync(root, { recursive: true }); } catch { }
  return join(root, 'fluid-session.json');
}

function loadSession() {
  try { return JSON.parse(readFileSync(sessionFile(), 'utf8')); } catch { return {}; }
}

function saveSession(data) {
  try { writeFileSync(sessionFile(), JSON.stringify(data), { mode: 0o600 }); } catch { }
}

export class EmbeddedPowers {
  constructor({ emit = () => {}, opening = () => {} } = {}) {
    this.emit = emit;
    this.opening = opening;
    this.active = null;
    this.sid = null;
    const saved = loadSession();
    this.messages = Array.isArray(saved.messages) ? saved.messages : null;
    this.selection = saved.selection || null;
    this.options = null;
    this.pending = new Map();
    this.worker = null;
    this.buffer = '';
    this.restarting = false;
    this.narrationHistory = { type: 'narration-history', enabled: true, items: [] };
    this.startWorker();
  }

  persist() {
    saveSession({ messages: this.messages, selection: this.selection || null, updatedAt: new Date().toISOString() });
  }

  startWorker() {
    if (this.worker && !this.worker.killed) return;
    const workspace = process.env.NOVA_FLUID_WORKSPACE || join(homedir(), 'NovaProjects');
    try { mkdirSync(workspace, { recursive: true }); } catch { }
    const bin = resolveNodeBinary();
    const child = spawn(bin, [workerPath], {
      cwd: workspace,
      env: workerEnv(process.env, {
        NOVA_FLUID_WORKSPACE: workspace,
        NOVA_NODE_BIN: bin,
        NOVA_PROJECTS: workspace,
      }),
      stdio: ['pipe', 'pipe', 'pipe'],
    });
    this.worker = child;
    this.buffer = '';
    child.stdout.setEncoding('utf8');
    child.stderr.setEncoding('utf8');
    child.stdout.on('data', chunk => this.onStdout(chunk));
    child.stderr.on('data', chunk => {
      const text = String(chunk || '').trim();
      if (text) this.emit({ type: 'terminal-output', channel: 'stderr', text: text.slice(0, 4000) });
    });
    child.on('exit', (code, signal) => {
      this.worker = null;
      const pending = [...this.pending.values()];
      this.pending.clear();
      for (const item of pending) item.reject(new Error('Powers worker stopped.'));
      if (this.active) {
        this.active = null;
        this.emit({ type: 'failure', message: 'The build worker stopped. Fluid is still running; send the request again to continue.' });
        this.emit({ type: 'idle' });
      }
      if (!this.restarting) {
        this.restarting = true;
        setTimeout(() => { this.restarting = false; this.startWorker(); }, 250);
      }
      void code; void signal;
    });
  }

  onStdout(chunk) {
    this.buffer += chunk;
    let idx;
    while ((idx = this.buffer.indexOf('\n')) >= 0) {
      const line = this.buffer.slice(0, idx);
      this.buffer = this.buffer.slice(idx + 1);
      if (!line.trim()) continue;
      let msg;
      try { msg = JSON.parse(line); } catch { continue; }
      if (msg.op === 'event' && msg.event) {
        if (msg.event.type === 'narration-history') this.narrationHistory = msg.event;
        if (msg.event.type === 'idle') this.active = null;
        this.emit(msg.event);
        continue;
      }
      if (msg.op === 'opening' && msg.target) {
        const signal = this.active || new AbortController().signal;
        Promise.resolve(this.opening(msg.target, signal)).catch(() => {});
        continue;
      }
      if (msg.id && this.pending.has(msg.id)) {
        const item = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.ok) item.resolve(msg.result);
        else item.reject(new Error(msg.error || 'Worker request failed.'));
      }
    }
  }

  historyEvent() {
    return this.narrationHistory;
  }

  request(op, payload = {}, timeoutMs = 0) {
    this.startWorker();
    const id = randomUUID();
    return new Promise((resolve, reject) => {
      const timer = timeoutMs > 0 ? setTimeout(() => {
        this.pending.delete(id);
        reject(new Error('Powers worker timed out.'));
      }, timeoutMs) : null;
      this.pending.set(id, {
        resolve: value => { if (timer) clearTimeout(timer); resolve(value); },
        reject: error => { if (timer) clearTimeout(timer); reject(error); },
      });
      try {
        this.worker.stdin.write(JSON.stringify({ id, op, ...payload }) + '\n');
      } catch (error) {
        this.pending.delete(id);
        if (timer) clearTimeout(timer);
        reject(error);
      }
    });
  }

  async check() {
    try {
      const result = await this.request('check', {}, 20000);
      return result;
    } catch (error) {
      this.emit({ type: 'connection', connected: false, embedded: true, message: String(error?.message || error) });
      return null;
    }
  }

  async send(raw) {
    const text = String(raw ?? '').trim();
    if (!text || text.length > 4000) {
      this.emit({ type: 'failure', message: 'Enter a message of up to 4,000 characters.' });
      this.emit({ type: 'idle' });
      return;
    }
    if (this.active) return;
    const ac = new AbortController();
    this.active = ac;
    this.emit({ type: 'state', message: 'Powers is working…' });
    try {
      const result = await this.request('send', { text, messages: this.messages, selection: this.selection });
      if (result?.messages) this.messages = result.messages;
      if (result?.selection) this.selection = result.selection;
      this.persist();
    } catch (error) {
      if (this.active === ac) {
        this.emit({
          type: 'failure',
          message: ac.signal.aborted ? 'Stop requested. Already dispatched actions may finish.' : String(error?.message || error).slice(0, 300),
        });
        this.emit({ type: 'idle' });
      }
    } finally {
      if (this.active === ac) this.active = null;
    }
  }

  cancel() {
    this.active?.abort();
    this.sid = null;
    void this.request('cancel', {}, 4000).catch(() => {
      try { this.worker?.kill('SIGTERM'); } catch { }
    });
    setTimeout(() => {
      if (this.active) {
        try { this.worker?.kill('SIGTERM'); } catch { }
      }
    }, 1500);
  }

  async catalog(choice) {
    if (choice === undefined) {
      const result = await this.request('catalog', {}, 60000);
      this.options = result;
      return { ...result, active: this.selection || result?.active || null };
    }
    const result = await this.request('select', { choice }, 15000);
    this.selection = result;
    this.persist();
    return result;
  }

  async browserFrame(signal) {
    if (signal?.aborted) return null;
    try { return await this.request('browserFrame', {}, 15000); }
    catch { return null; }
  }
}
