/** macOS host tools for Nova Desktop. Phone control stays in the ADB tools. */
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { homedir } from 'node:os';
import { resolve } from 'node:path';
import { macDesktop } from './nova-macos-desktop.mjs';
import { launchGui, openMacUrl } from './nova-gui-app.mjs';

const exec = promisify(execFile);
const LIMIT = 60_000;
const clip = value => {
  const text = String(value || '').trim();
  return text.length <= LIMIT ? text : `${text.slice(0, LIMIT)}\n…[truncated ${text.length - LIMIT} chars]`;
};
async function run(file, args = [], timeout = 30_000) {
  try {
    const result = await exec(file, args.map(String), { timeout, maxBuffer: 4 * 1024 * 1024, encoding: 'utf8' });
    return { ok: true, output: clip(result.stdout || result.stderr) };
  } catch (error) {
    return { ok: false, output: clip(error.stderr || error.stdout || error.message) };
  }
}
const unavailable = name => ({ ok: false, error: `${name} is not supported by Nova Desktop on macOS.` });

export const SisterComputer = Object.freeze({
  async exec(command, { timeout = 120_000, cwd = '' } = {}) {
    const args = ['-lc', String(command || '')];
    if (cwd) {
      const quote = value => `'${String(value).replace(/'/g, `'\\''`)}'`;
      args[1] = `cd -- ${quote(cwd)} && ${args[1]}`;
    }
    return run('/bin/zsh', args, timeout);
  },
  async cmd(command, options) { return this.exec(command, options); },
  async ps({ filter = '', limit = 40 } = {}) { return macDesktop('ps', { filter, limit }); },
  async kill(target, { force = true } = {}) {
    const value = String(target || '').trim();
    if (!value || /[\0\r\n]/.test(value)) return { ok: false, error: 'kill needs a process id or name.' };
    return /^\d+$/.test(value)
      ? run('/bin/kill', [force ? '-KILL' : '-TERM', value])
      : run('/usr/bin/pkill', [...(force ? ['-KILL'] : []), '-x', value]);
  },
  async start(file) { return launchGui({ app: String(file || '') }); },
  async openUrl(url) { return openMacUrl(url); },
  async services({ filter = '' } = {}) {
    const result = await run('/bin/launchctl', ['list']);
    if (result.ok && filter) result.output = result.output.split('\n').filter(line => line.toLowerCase().includes(String(filter).toLowerCase())).join('\n');
    return result;
  },
  async service(name) {
    const target = String(name || '').trim();
    if (!/^[A-Za-z0-9_.-]{1,200}$/.test(target)) return { ok: false, error: 'service needs a valid launchd label.' };
    return run('/bin/launchctl', ['print', `gui/${process.getuid()}/${target}`]);
  },
  async net() { return run('/sbin/ifconfig', ['-a']); },
  async ping(host, { count = 4 } = {}) {
    const target = String(host || '').trim();
    const packets = Math.max(1, Math.min(20, Number(count) || 4));
    if (!target || /[\0\r\n]/.test(target)) return { ok: false, error: 'ping needs a host.' };
    return run('/sbin/ping', ['-c', String(packets), target], 30_000);
  },
  async fetchUrl(url, { method = 'GET', headers = {} } = {}) {
    try {
      const target = new URL(String(url || ''));
      if (!['http:', 'https:'].includes(target.protocol) || target.username || target.password) return { ok: false, error: 'Use a public HTTP or HTTPS URL.' };
      const response = await fetch(target, { method: String(method || 'GET').toUpperCase(), headers, signal: AbortSignal.timeout(20_000) });
      const output = clip(await response.text());
      return { ok: response.ok, status: response.status, output };
    } catch (error) { return { ok: false, error: String(error?.message || error) }; }
  },
  async disk({ path = '' } = {}) { return run('/bin/df', ['-h', path ? resolve(path) : '/']); },
  async find(name, { root = homedir(), limit = 100 } = {}) {
    const pattern = String(name || '').trim();
    if (!pattern || /[\0\r\n]/.test(pattern)) return { ok: false, error: 'find needs a name or pattern.' };
    const result = await run('/usr/bin/find', [resolve(root), '-iname', pattern, '-print', '-quit'], 30_000);
    if (result.ok && !result.output) result.output = `No match found (limit ${Math.max(1, Math.min(Number(limit) || 100, 500))}).`;
    return result;
  },
  async clipboard(value = null) {
    if (value !== null && value !== undefined) return unavailable('Clipboard writes');
    return run('/usr/bin/pbpaste');
  },
  async screenshot(path = '') { return macDesktop('screenshot', { path }); },
  async windows({ filter = '' } = {}) { return macDesktop('windows', { filter }); },
  async focus(title) { return macDesktop('focus', { title }); },
  async keys(sequence) { return macDesktop('keys', { sequence }); },
  async typeText(text) { return macDesktop('type', { text }); },
  async click(x, y, options = {}) { return macDesktop('click', { x, y, ...options }); },
  async audio(action = 'status') {
    const verb = String(action || 'status').toLowerCase();
    if (verb === 'status') return run('/usr/bin/osascript', ['-e', 'get volume settings']);
    if (verb === 'mute') return run('/usr/bin/osascript', ['-e', 'set volume output muted true']);
    if (verb === 'unmute') return run('/usr/bin/osascript', ['-e', 'set volume output muted false']);
    return unavailable('Audio control');
  },
  async env({ name = '' } = {}) {
    if (!name) return { ok: true, output: Object.keys(process.env).sort().join('\n') };
    const value = process.env[name] || '';
    const secretName = /key|token|secret|password|credential/i.test(name);
    return { ok: true, name, value: secretName && value ? '[stored]' : value };
  },
  async path() { return { ok: true, output: process.env.PATH || '' }; },
  async power(action = 'status') {
    if (String(action).toLowerCase() !== 'status') return unavailable('Power state changes');
    return run('/usr/bin/pmset', ['-g']);
  },
  async apps({ filter = '' } = {}) { return macDesktop('apps', { filter }); },
  async launchApp(name) { return launchGui({ app: String(name || '') }); },
  async sessions() { return run('/usr/bin/who'); },
  async profile() { return run('/usr/sbin/system_profiler', ['SPHardwareDataType'], 30_000); },
});
