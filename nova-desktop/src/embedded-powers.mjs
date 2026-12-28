import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { resolveNodeBinary, workerEnv } from './node-bin.mjs';
import { loadSession, saveSession } from './session-store.mjs';

const base = dirname(fileURLToPath(import.meta.url));
const workerPath = join(base, 'powers-worker.mjs');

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
    this.taskQueue = [];
    this.worker = null;
    this.buffer = '';
    this.restarting = false;
    this.recoveryAttempts = 0;
    this.recoveryWindowStarted = 0;
    this.startWorker();
  }

  persist() {
    saveSession({ messages: this.messages, selection: this.selection || null });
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
        NOVA_FLUID_APP_DATA_DIR: process.env.NOVA_FLUID_APP_DATA_DIR || '',
        NOVA_POWERS_ROOT: process.env.NOVA_POWERS_ROOT || join(homedir(), 'Nova-Powers-CLI'),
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
      for (const item of pending) item.reject(new Error('The background process stopped.'));
      if (this.active) {
        // Keep the active controller and request ownership intact. send() has
        // a bounded replay path below, so a transient worker exit does not
        // discard the task or force the user to re-enter it.
      }
      if (!this.restarting) {
        this.restarting = true;
        const now = Date.now();
        if (!this.recoveryWindowStarted || now - this.recoveryWindowStarted > 300000) {
          this.recoveryWindowStarted = now;
          this.recoveryAttempts = 0;
        }
        this.recoveryAttempts += 1;
        const attempt = this.recoveryAttempts;
        const reason = `Background process stopped${code != null ? ` with exit code ${code}` : signal ? ` after ${signal}` : ''}.`;
        this.emit({
          type: 'narration', id: `recovery-${now}`, seq: now, status: 'running',
          doing: 'Recovering the background process.',
          why: reason,
          using: 'Nova recovery system',
          progress: `Automatic recovery attempt ${attempt} of 2.`,
          result: '', error: '', next: 'Restart the process and verify it before accepting another request.',
          confirmed: false, assumption: false,
          speak: 'The background process stopped. I am recovering it now.'
        });
        if (attempt > 2) {
          this.restarting = false;
          this.emit({
            type: 'narration-update', id: `recovery-${now}`, seq: now, status: 'blocked',
            doing: 'Automatic recovery stopped.',
            why: 'The background process failed more than twice in the recovery window.',
            using: 'Nova recovery system',
            progress: 'No command was replayed.', result: '', error: 'Recovery limit reached.',
            next: 'Review the preserved conversation and start a new task after the runtime is repaired.',
            confirmed: true, assumption: false,
            speak: 'Automatic recovery is blocked after two attempts.'
          });
          return;
        }
        setTimeout(async () => {
          this.restarting = false;
          this.startWorker();
          try {
            await this.request('check', {}, 10000);
            this.emit({
              type: 'narration-update', id: `recovery-${now}`, seq: now, status: 'completed',
              doing: 'Recovered the background process.',
              why: 'The process restarted after the failure.',
              using: 'Nova recovery system', progress: 'Health check passed.',
              result: 'Powers is ready for the next request.', error: '', next: '',
              confirmed: true, assumption: false,
              speak: 'The background process recovered and passed its health check.'
            });
          } catch (error) {
            this.emit({
              type: 'narration-update', id: `recovery-${now}`, seq: now, status: 'failed',
              doing: 'Recovery failed.', why: 'The restarted process did not pass its health check.',
              using: 'Nova recovery system', progress: 'The failed request was not replayed.', result: '',
              error: String(error?.message || error).slice(0, 300), next: 'Keep the session open and wait for the next bounded recovery attempt.',
              confirmed: true, assumption: false,
              speak: 'Recovery failed. I will keep the session safe and stop retrying this request.'
            });
          }
        }, 250);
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
        if (msg.event.type === 'conversation-state' && Array.isArray(msg.event.messages)) {
          this.messages = msg.event.messages;
          this.persist();
          continue;
        }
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
    return { messages: Array.isArray(this.messages) ? this.messages.slice(-60) : [] };
  }

  request(op, payload = {}, timeoutMs = 0) {
    this.startWorker();
    const id = randomUUID();
    return new Promise((resolve, reject) => {
      const timer = timeoutMs > 0 ? setTimeout(() => {
        this.pending.delete(id);
        reject(new Error('The background process timed out.'));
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
    let replayedAfterWorkerExit = false;
    try {
      let result;
      while (true) {
        try {
          result = await this.request('send', { text, messages: this.messages, selection: this.selection });
          break;
        } catch (error) {
          const stopped = /The background process stopped/i.test(String(error?.message || error));
          if (!stopped || replayedAfterWorkerExit || ac.signal.aborted) throw error;
          replayedAfterWorkerExit = true;
          this.emit({ type: 'state', message: 'The background process stopped briefly. Recovering your request…' });
          await new Promise(resolve => setTimeout(resolve, 900));
          this.active = ac;
          await this.request('check', {}, 10000);
        }
      }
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
      const next = this.taskQueue.shift();
      if (next) queueMicrotask(() => void this.send(next));
    }
  }

  queue(raw) {
    const text = String(raw ?? '').trim();
    if (!text || text.length > 4000) return false;
    if (this.active) {
      this.taskQueue.push(text);
      this.emit({ type: 'task-queued', message: `Task queued behind the current work. ${this.taskQueue.length} task${this.taskQueue.length === 1 ? '' : 's'} waiting.` });
      return true;
    }
    void this.send(text);
    return true;
  }

  async chat(raw) {
    const text = String(raw ?? '').trim();
    if (!text || text.length > 4000) return;
    try {
      const result = await this.request('chat', { text, messages: loadSession().messages || this.messages || null, selection: this.selection || loadSession().selection || null }, 0);
      if (Array.isArray(result?.messages)) this.messages = result.messages;
      if (result?.selection) this.selection = result.selection;
      this.persist();
    } catch (error) {
      this.messages = loadSession().messages || this.messages;
      this.emit({ type: 'chat-failure', message: String(error?.message || error).slice(0, 300) });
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

  settingsSnapshot() { return this.request('settings', {}, 15000); }
  saveProviderKey(provider, key) {
    if (this.active) return Promise.reject(new Error('Finish the current task before changing provider keys.'));
    return this.request('provider-key', { provider, key }, 15000);
  }
  setApprovalRequired(required) {
    if (this.active) return Promise.reject(new Error('Finish the current task before changing approval gates.'));
    return this.request('approval-setting', { required }, 15000);
  }

  async browserFrame(signal) {
    if (signal?.aborted) return null;
    try { return await this.request('browserFrame', {}, 15000); }
    catch { return null; }
  }

  browserControl(action, payload = {}) {
    if (!['takeover', 'return', 'input'].includes(action)) return Promise.reject(new Error('Unsupported browser control action.'));
    return this.request('browserControl', { action, payload }, 10000);
  }
}
