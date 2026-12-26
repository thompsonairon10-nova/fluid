import { closeSync, mkdirSync, openSync, readFileSync, renameSync, statSync, unlinkSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

export function sessionRoot() {
  return process.env.NOVA_FLUID_SESSION_DIR || join(homedir(), 'Library', 'Application Support', 'powers-liquid-electron');
}

export function sessionFile() {
  const root = sessionRoot();
  try { mkdirSync(root, { recursive: true }); } catch { }
  return join(root, 'fluid-session.json');
}

export function loadSession() {
  try { return JSON.parse(readFileSync(sessionFile(), 'utf8')); } catch { return {}; }
}

export function saveSession(patch = {}) {
  const file = sessionFile();
  const lock = `${file}.lock`;
  let fd = null;
  try {
    for (let attempt = 0; attempt < 50; attempt += 1) {
      try { fd = openSync(lock, 'wx', 0o600); break; } catch (error) {
        if (error?.code !== 'EEXIST') throw error;
        try {
          if (Date.now() - statSync(lock).mtimeMs > 10000) unlinkSync(lock);
        } catch { }
        Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 10);
      }
    }
    if (fd == null) throw Error('Session save lock timed out.');
    const current = loadSession();
    const next = { ...current, ...patch, updatedAt: new Date().toISOString() };
    const temp = `${file}.${process.pid}.${Date.now()}.tmp`;
    writeFileSync(temp, JSON.stringify(next), { mode: 0o600 });
    renameSync(temp, file);
    return next;
  } catch {
    return { ...loadSession(), ...patch };
  } finally {
    if (fd != null) closeSync(fd);
    try { unlinkSync(lock); } catch { }
  }
}

export function liveNarrationEnabled(session = loadSession()) {
  return session.liveNarration !== false;
}
