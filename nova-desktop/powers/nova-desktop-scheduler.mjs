import { execFile } from 'node:child_process';
import { readdirSync, readFileSync, mkdirSync, unlinkSync, writeFileSync, renameSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HOME = process.env.NOVA_LINK_HOME || join(homedir(), '.nova-cli');
const DIR = join(HOME, 'schedules');
const LABEL_PREFIX = 'com.nova.desktop.schedule.';
const safeId = value => { const id = String(value || '').trim().toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 64); if (!id) throw Error('A schedule name is required.'); return id; };
const recordPath = id => join(DIR, `${safeId(id)}.json`);
const plistPath = id => join(homedir(), 'Library', 'LaunchAgents', `${LABEL_PREFIX}${safeId(id)}.plist`);
const xml = value => String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');
function run(file, args = [], timeout = 30000) { return new Promise(resolve => execFile(file, args, { timeout, encoding: 'utf8' }, (error, stdout, stderr) => resolve({ ok: !error, output: String(error ? (stderr || stdout || error.message) : stdout).trim() }))); }
function read(id) { try { return JSON.parse(readFileSync(recordPath(id), 'utf8')); } catch (error) { if (error.code === 'ENOENT') return null; throw error; } }
function write(record) { mkdirSync(DIR, { recursive: true, mode: 0o700 }); const file = recordPath(record.id); const temp = `${file}.${process.pid}.tmp`; writeFileSync(temp, JSON.stringify(record, null, 2), { mode: 0o600 }); renameSync(temp, file); }
function requireMac() { if (process.platform !== 'darwin') throw Error('Persistent desktop schedules are currently supported on macOS only.'); }
function launchdXml(record) {
  const node = process.env.NOVA_NODE_BIN || process.execPath;
  const runner = fileURLToPath(new URL('./nova-scheduled-runner.mjs', import.meta.url));
  const args = [node, runner, record.id].map(value => `    <string>${xml(value)}</string>`).join('\n');
  const trigger = record.trigger === 'daily' ? `    <key>StartCalendarInterval</key>\n    <dict><key>Hour</key><integer>${record.hour}</integer><key>Minute</key><integer>${record.minute}</integer></dict>` : `    <key>StartInterval</key>\n    <integer>${record.intervalSeconds}</integer>`;
  return `<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">\n<plist version="1.0"><dict><key>Label</key><string>${xml(LABEL_PREFIX + record.id)}</string><key>ProgramArguments</key><array>\n${args}\n</array>\n${trigger}<key>RunAtLoad</key><false/><key>StandardOutPath</key><string>${xml(join(DIR, record.id + '.log'))}</string><key>StandardErrorPath</key><string>${xml(join(DIR, record.id + '.err'))}</string></dict></plist>\n`;
}
async function bootstrap(record) { await bootout(record.id); mkdirSync(join(homedir(), 'Library', 'LaunchAgents'), { recursive: true, mode: 0o700 }); const file = plistPath(record.id); writeFileSync(file, launchdXml(record), { mode: 0o600 }); return run('/bin/launchctl', ['bootstrap', `gui/${process.getuid()}`, file]); }
async function bootout(id) { const file = plistPath(id); const result = await run('/bin/launchctl', ['bootout', `gui/${process.getuid()}`, file]); try { unlinkSync(file); } catch (error) { if (error.code !== 'ENOENT') return { ok: false, output: error.message }; } return result.ok || /Could not find service/i.test(result.output) ? { ok: true, output: result.output } : result; }
export async function scheduleCreate(name, options = {}) {
  requireMac(); const id = safeId(name); const command = String(options.command || '').trim(); if (!command) return { ok: false, error: 'A command is required.' };
  const trigger = String(options.trigger || 'interval').toLowerCase() === 'daily' ? 'daily' : 'interval'; const intervalSeconds = Math.max(60, Math.min(604800, Number(options.intervalSeconds || options.interval || 3600) || 3600)); let hour = 9, minute = 0;
  if (options.at) { const match = String(options.at).match(/^(\d{1,2}):(\d{2})$/); if (!match || Number(match[1]) > 23 || Number(match[2]) > 59) return { ok: false, error: 'Daily time must use HH:MM.' }; hour = Number(match[1]); minute = Number(match[2]); }
  const old = read(id); const record = { id, name: String(name).trim(), command, args: String(options.args || ''), trigger, intervalSeconds, hour, minute, enabled: true, createdAt: old?.createdAt || new Date().toISOString(), updatedAt: new Date().toISOString() }; write(record);
  const launched = await bootstrap(record);
  if (launched.ok) return { ok: true, schedule: record };
  try { unlinkSync(recordPath(id)); } catch { /* already absent */ }
  try { unlinkSync(plistPath(id)); } catch { /* already absent */ }
  return { ok: false, error: launched.output || 'launchd rejected the schedule.' };
}
export function scheduleList() { mkdirSync(DIR, { recursive: true, mode: 0o700 }); return readdirSync(DIR).filter(file => file.endsWith('.json')).map(file => { try { return JSON.parse(readFileSync(join(DIR, file), 'utf8')); } catch { return null; } }).filter(Boolean); }
export async function scheduleDelete(name) { requireMac(); const id = safeId(name); const result = await bootout(id); try { unlinkSync(recordPath(id)); } catch (error) { if (error.code !== 'ENOENT') return { ok: false, error: error.message }; } return { ...result, deleted: id }; }
export async function scheduleRun(name) { requireMac(); const record = read(name); if (!record) return { ok: false, error: 'Schedule not found.' }; const runner = fileURLToPath(new URL('./nova-scheduled-runner.mjs', import.meta.url)); return { ...await run(process.env.NOVA_NODE_BIN || process.execPath, [runner, record.id], 120000), schedule: record }; }
