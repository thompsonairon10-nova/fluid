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
  // Keep worker settings to known runtime variables and paths. Provider and
  // GitHub credentials stay in the existing Vault/private config rather than
  // being inherited by tool-launched child processes.
  const allowed = new Set([
    'PATH', 'HOME', 'USER', 'SHELL', 'TMPDIR', 'TEMP', 'USERPROFILE',
    'ANDROID_HOME', 'ANDROID_SDK_ROOT', 'ANDROID_SERIAL', 'ANDROID_JAR', 'JAVA_HOME', 'JAVAC', 'D8', 'PLAYWRIGHT_BROWSERS_PATH',
    'ADB', 'ADB_PATH', 'NOVA_ADB', 'NOVA_ADB_SERIAL', 'TAILSCALE_BIN', 'TAILSCALE_EXE',
    'NOVA_LINK_HOME', 'NOVA_CLI_HOME', 'NOVA_STORE', 'NOVA_FLUID_WORKSPACE',
    'NOVA_FLUID_APP_DATA_DIR', 'NOVA_FLUID_SESSION_DIR', 'NOVA_FLUID_REQUIRE_APPROVAL',
    'NOVA_PROJECTS', 'NOVA_PROJECTS_DIR', 'NOVA_NODE_BIN', 'NOVA_BROWSER_ENGINE',
    'NOVA_BROWSER_HEADLESS', 'NOVA_BROWSER_PROFILE', 'NOVA_BROWSER_TIMEOUT',
    'NOVA_CONTEXT_LIMIT', 'NOVA_CONTEXT_SOFT_TOKENS', 'NOVA_CONTEXT_TOKENS', 'NOVA_MAX_ROUNDS',
    'NOVA_DISABLE_AUTO_COLLECTIVE', 'NOVA_DISABLE_INSTANT_LOCAL', 'NOVA_GLIMMER_FALLBACK',
    'NOVA_POWERS_CLASSIC', 'NOVA_POWERS_TERMINAL_ECHO', 'NOVA_TERMINAL_MIRROR',
    'NOVA_TERMINAL_MIRROR_FILE', 'NOVA_TERMINAL_MODEL_FOLLOW', 'NOVA_TOOLCHAIN',
    'NOVA_TOOLCHAIN_HOME', 'NOVA_SKILLS_DIR', 'NOVA_SKILL_FACTORY_AUTO', 'NOVA_SKILL_REGISTRY',
    'NOVA_SKILL_SHELF_FACTS', 'NOVA_SKILL_SHELF_HANDOFF', 'NOVA_SKILL_SHELF_HISTORY',
    'NOVA_SKILL_SHELF_STATE', 'NOVA_MCP_PORT', 'NOVA_MCP_READ_ONLY_STARTUP',
    'NOVA_REA_ARTIFACT_ROOT', 'NOVA_REA_CLI', 'NOVA_PHONE_PACKAGE', 'NOVA_PHONE_ROOT',
    'NOVA_PHONE_SOURCE', 'NOVA_GITHUB_REPO', 'NOVA_COMBINE_ROOT', 'NOVA_COMBINE_CLI_ROOT',
    'NOVA_POWERS_ROOT', 'NOVA_CLIHUB_ROOT', 'NOVA_REAL_HOME', 'NOVA_MEDIA_HOME',
    'NOVA_WORKSHOP_DIR', 'NOVA_UI_HISTORY_HOME', 'NOVA_SHOULDER_DIR', 'NOVA_SHOULDER_INTERVAL_MS',
    'NOVA_SHOULDER_REPOS', 'NOVA_SHOULDER_INSTALL_DAYS', 'NOVA_SITE_AWAKEN',
    'NOVA_JOB_AWAKEN', 'NOVA_INFER_LOCK', 'NOVA_PICKER_DEBUG', 'NOVA_UI_SERIAL',
    'NOVA_STREAM_PORT', 'NOVA_STREAM_IDLE_MS', 'NOVA_PYTHON', 'NOVA_LOCAL_MODEL',
    'NOVA_LOCAL_MODEL_PORT', 'NOVA_LOCAL_MODEL_MANAGE', 'NOVA_ACTIVE_MODEL',
    'WHISPER_BIN', 'WHISPER_MODEL',
    'OPENROUTER_API_BASE', 'OMNIROUTE_BASE_URL', 'NO_COLOR', 'NOVA_LOCAL_MODEL_URL',
    'NOVA_GLIMMER_URL', 'NOVA_GLIMMER_MODEL', 'NOVA_INTERACTION_AUTO',
    'NOVA_POWERS_FORCE_PICKER', 'NOVA_POWERS_UI',
    'NOVA_OMNIROUTE_BASE_URL', 'NOVA_INTERACTION_DIR', 'NOVA_INTERACTION_REGISTRY',
    'NOVA_AGENT_CONTEXT', 'NOVA_AGENT_ENDPOINT', 'NOVA_AGENT_MODEL', 'NOVA_CORE_CONTEXT',
    'NOVA_CORE_ENDPOINT', 'NOVA_ANTIGRAVITY_MCP_HOST', 'NOVA_ANTIGRAVITY_MCP_PORT',
    'NOVA_JARVIS_ENGINE_DIR', 'NOVA_JARVIS_ENGINE_PORT', 'NOVA_JARVIS_ENGINE_WATCHDOG',
    'NOVA_JARVIS_MCP_SERVERS', 'NOVA_LEDGER_DIR', 'NOVA_OPENCODE_DB', 'OPENCODE_SERVE_URL',
    'NOVA_POWERS_ENTRY', 'NOVA_POWERS_UI_PORT', 'NOVA_ANTIGRAVITY_LINK_TOKEN_FILE',
    'API_PORT', 'COMBINE_REPO', 'NODE_BINARY', 'NODE_ENV',
    'PORT', 'POWERS_REPO',
  ]);
  const env = Object.fromEntries(Object.entries(source).filter(([key]) => allowed.has(key)));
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
