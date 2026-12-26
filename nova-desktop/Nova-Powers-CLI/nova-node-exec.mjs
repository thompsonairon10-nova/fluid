// Resolve a real Node.js binary. Inside Electron, process.execPath is the
// desktop app itself; spawning it with --check or a script relaunches Fluid.
import { existsSync } from 'node:fs';
import { delimiter, dirname, join } from 'node:path';
import { homedir } from 'node:os';
import { execFileSync } from 'node:child_process';

function isExecutable(path) {
  try { return Boolean(path) && existsSync(path); } catch { return false; }
}

function looksLikeElectron(path) {
  const base = String(path || '');
  return /Electron/i.test(base) || /Powers Liquid Classic Rain$/i.test(base) || Boolean(process.versions?.electron);
}

function candidateNodes() {
  const home = homedir();
  const fromEnv = [process.env.NOVA_NODE_BIN, process.env.NODE_BINARY, process.env.npm_node_execpath].filter(Boolean);
  const pathDirs = String(process.env.PATH || '').split(delimiter).filter(Boolean);
  const named = pathDirs.map(dir => join(dir, process.platform === 'win32' ? 'node.exe' : 'node'));
  return [
    ...fromEnv,
    ...named,
    join(home, '.local/bin/node'),
    '/usr/local/bin/node',
    '/opt/homebrew/bin/node',
    '/usr/bin/node',
  ];
}

let cached = '';

export function nodeExecutable() {
  if (cached && isExecutable(cached)) return cached;
  if (!process.versions?.electron && !looksLikeElectron(process.execPath) && isExecutable(process.execPath)) {
    cached = process.execPath;
    return cached;
  }
  for (const candidate of candidateNodes()) {
    if (!isExecutable(candidate) || looksLikeElectron(candidate)) continue;
    try {
      const out = execFileSync(candidate, ['-p', 'process.versions.electron||""'], { encoding: 'utf8', timeout: 4000 });
      if (String(out).trim()) continue;
      cached = candidate;
      return cached;
    } catch { /* try next */ }
  }
  cached = process.execPath;
  return cached;
}

export function usingElectronBinaryAsNode(bin = nodeExecutable()) {
  return Boolean(process.versions?.electron) && bin === process.execPath;
}

export function nodeEnv(base = process.env) {
  const env = { ...base };
  const bin = nodeExecutable();
  const dir = dirname(bin);
  const pathNow = String(env.PATH || '');
  if (dir && !pathNow.split(delimiter).includes(dir)) env.PATH = `${dir}${delimiter}${pathNow}`;
  if (usingElectronBinaryAsNode(bin)) env.ELECTRON_RUN_AS_NODE = '1';
  else delete env.ELECTRON_RUN_AS_NODE;
  env.NOVA_NODE_BIN = bin;
  return env;
}

export function nodeArgv(args = []) {
  return Array.isArray(args) ? args.map(String) : [];
}
