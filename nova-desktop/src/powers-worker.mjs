// Isolated Powers worker. Runs under real Node (or Electron-as-Node) so
// builds, syntax checks, and child processes cannot relaunch the GUI.
import { mkdirSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { EmbeddedPowers } from './embedded-powers-runtime.mjs';

const workspace = process.env.NOVA_FLUID_WORKSPACE || join(homedir(), 'NovaProjects');
try { mkdirSync(workspace, { recursive: true }); } catch { }
try { process.chdir(workspace); } catch { }
process.env.NOVA_FLUID_WORKSPACE = workspace;
process.env.NOVA_PROJECTS = process.env.NOVA_PROJECTS || workspace;
process.env.NOVA_PROJECTS_DIR = process.env.NOVA_PROJECTS_DIR || join(homedir(), '.nova-cli', 'projects');
let requireOwnerApproval = true;
try { requireOwnerApproval = JSON.parse(readFileSync(join(process.env.NOVA_FLUID_APP_DATA_DIR || join(homedir(), 'Library', 'Application Support', 'powers-liquid-electron'), 'approval-settings.json'), 'utf8')).requireOwnerApproval !== false; } catch { }
process.env.NOVA_FLUID_REQUIRE_APPROVAL = requireOwnerApproval ? '1' : '0';

const send = (msg) => {
  try { process.stdout.write(JSON.stringify(msg) + '\n'); } catch { }
};

// Background work uses the same event channel as foreground turns. Keeping this
// bridge in the existing worker preserves the single worker and the current UI.
globalThis.__novaDesktopBackgroundNarration = event => {
  if (!event || typeof event !== 'object') return false;
  send({ op: 'event', event });
  return true;
};

function emitWorkerEvent(event) {
  if (event?.type === 'narration' || event?.type === 'narration-update' || event?.background === true) {
    return globalThis.__novaDesktopBackgroundNarration(event);
  }
  send({ op: 'event', event });
  return true;
}

let client;
globalThis.__novaDesktopStream = ({ channel, text }) => {
  if (!text) return;
  send({ op: 'event', event: { type: 'terminal-output', channel: channel === 'stderr' ? 'stderr' : 'stdout', text: String(text).slice(0, 20000) } });
};

client = new EmbeddedPowers({
  emit: emitWorkerEvent,
  opening: target => send({ op: 'opening', target }),
});
// A runtime/skill may publish an A2A message without knowing how the parent
// process transports it. The parent validates and routes the envelope.
globalThis.__novaA2ASend = message => {
  if (message && typeof message === 'object') send({ op: 'peer', message });
};
let chain = Promise.resolve();
const enqueue = (fn) => {
  chain = chain.then(fn, fn);
  return chain;
};

async function handle(msg) {
  const id = msg?.id;
  try {
    if (msg.op === 'check') {
      const result = await client.check();
      send({ id, ok: true, result });
      return;
    }
    if (msg.op === 'send') {
      if (Array.isArray(msg.messages)) client.messages = msg.messages;
      if (msg.selection) client.selection = msg.selection;
      await client.send(msg.text);
      send({ id, ok: true, result: { messages: client.messages, selection: client.selection || null } });
      return;
    }
    if (msg.op === 'chat') {
      if (Array.isArray(msg.messages)) client.messages = msg.messages;
      if (msg.selection && typeof msg.selection === 'object') client.selection = msg.selection;
      await client.chat(msg.text);
      send({ id, ok: true, result: { messages: client.messages, selection: client.selection || null } });
      return;
    }
    if (msg.op === 'cancel') {
      client.cancel();
      send({ id, ok: true, result: true });
      return;
    }
    if (msg.op === 'a2a') {
      if (msg.message && typeof msg.message === 'object') client.receiveA2A(msg.message);
      send({ id, ok: true, result: true });
      return;
    }
    if (msg.op === 'a2a-send') {
      globalThis.__novaA2ASend(msg.message);
      send({ id, ok: true, result: true });
      return;
    }
    if (msg.op === 'catalog') {
      const result = await client.catalog(msg.choice);
      send({ id, ok: true, result });
      return;
    }
    if (msg.op === 'settings') {
      send({ id, ok: true, result: await client.settingsSnapshot() });
      return;
    }
    if (msg.op === 'provider-key') {
      send({ id, ok: true, result: await client.saveProviderKey(msg.provider, msg.key) });
      return;
    }
    if (msg.op === 'approval-setting') {
      send({ id, ok: true, result: await client.setApprovalRequired(msg.required) });
      return;
    }
    if (msg.op === 'select') {
      const result = await client.catalog(msg.choice);
      send({ id, ok: true, result });
      return;
    }
    if (msg.op === 'browserFrame') {
      const ac = new AbortController();
      const result = await client.browserFrame(ac.signal);
      send({ id, ok: true, result });
      return;
    }
    if (msg.op === 'browserControl') {
      const result = await client.browserControl(msg.action, msg.payload || {});
      send({ id, ok: true, result });
      return;
    }
    if (msg.op === 'ping') {
      send({ id, ok: true, result: { pid: process.pid, workspace, execPath: process.execPath, electron: Boolean(process.versions?.electron) } });
      return;
    }
    send({ id, ok: false, error: 'Unknown worker operation.' });
  } catch (error) {
    send({ id, ok: false, error: String(error?.message || error) });
  }
}

const rl = createInterface({ input: process.stdin, crlfDelay: Infinity });
rl.on('line', line => {
  const text = String(line || '').trim();
  if (!text) return;
  let msg;
  try { msg = JSON.parse(text); } catch { send({ ok: false, error: 'Invalid worker message.' }); return; }
    if (msg.op === 'cancel' || msg.op === 'ping' || msg.op === 'chat' || msg.op === 'browserFrame' || msg.op === 'browserControl') void handle(msg);
  else enqueue(() => handle(msg));
});

process.on('uncaughtException', error => {
  send({ op: 'event', event: { type: 'failure', message: String(error?.message || error).slice(0, 300) } });
  send({ op: 'event', event: { type: 'idle' } });
});
process.on('unhandledRejection', reason => {
  send({ op: 'event', event: { type: 'failure', message: String(reason?.message || reason).slice(0, 300) } });
  send({ op: 'event', event: { type: 'idle' } });
});

send({ op: 'ready', pid: process.pid, workspace });
