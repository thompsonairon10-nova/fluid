import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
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
  const current = loadSession();
  const next = {
    ...current,
    ...patch,
    updatedAt: new Date().toISOString(),
  };
  try { writeFileSync(sessionFile(), JSON.stringify(next), { mode: 0o600 }); } catch { }
  return next;
}

export function liveNarrationEnabled(session = loadSession()) {
  return session.liveNarration !== false;
}
