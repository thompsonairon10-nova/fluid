import { existsSync } from 'node:fs';
import { delimiter, dirname, join } from 'node:path';
import { homedir } from 'node:os';
import { execFileSync } from 'node:child_process';

function usable(path) {
  try { return Boolean(path) && existsSync(path); } catch { return false; }
}

function isElectronBinary(path) {
  return /Electron\.app/i.test(path) || /Powers Liquid Classic Rain$/i.test(path);
}

export function resolveNodeBinary() {
  if (process.env.NOVA_NODE_BIN && usable(process.env.NOVA_NODE_BIN) && !isElectronBinary(process.env.NOVA_NODE_BIN)) {
    return process.env.NOVA_NODE_BIN;
  }
  if (!process.versions?.electron && usable(process.execPath) && !isElectronBinary(process.execPath)) {
    return process.execPath;
  }
  const home = homedir();
  const dirs = String(process.env.PATH || '').split(delimiter).filter(Boolean);
  const candidates = [
    ...dirs.map(dir => join(dir, 'node')),
    join(home, '.local/bin/node'),
    '/usr/local/bin/node',
    '/opt/homebrew/bin/node',
    '/usr/bin/node',
  ];
  for (const candidate of candidates) {
    if (!usable(candidate) || isElectronBinary(candidate)) continue;
    try {
      const out = execFileSync(candidate, ['-p', 'process.versions.electron||""'], { encoding: 'utf8', timeout: 4000 });
      if (String(out).trim()) continue;
      return candidate;
    } catch { /* next */ }
  }
  return process.execPath;
}

export function workerEnv(base, extras = {}) {
  const bin = extras.NOVA_NODE_BIN || resolveNodeBinary();
  const source = base || {};
  const allowed = /^(PATH|HOME|USER|SHELL|TMPDIR|TEMP|USERPROFILE|ANDROID_HOME|ANDROID_SDK_ROOT|JAVA_HOME|PLAYWRIGHT_BROWSERS_PATH|NOVA_LINK_HOME|NOVA_|OPENROUTER_|NVIDIA_|OMNIROUTE_|ROUTER_|EXPERIENTIAL_)$/;
  const env = Object.fromEntries(Object.entries(source).filter(([key]) => allowed.test(key)));
  Object.assign(env, extras, { NOVA_NODE_BIN: bin });
  const dir = dirname(bin);
  const parts = String(env.PATH || '').split(delimiter).filter(Boolean);
  for (const extra of [dir, join(homedir(), '.local/bin'), '/usr/local/bin', '/opt/homebrew/bin', '/usr/bin', '/bin']) {
    if (extra && !parts.includes(extra)) parts.unshift(extra);
  }
  env.PATH = parts.join(delimiter);
  if (bin === process.execPath && process.versions?.electron) env.ELECTRON_RUN_AS_NODE = '1';
  else delete env.ELECTRON_RUN_AS_NODE;
  delete env.ELECTRON_NO_ASAR;
  return env;
}
