import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';

const runGit = (args, cwd) => execFileSync('git', args, {
  cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 8 * 1024 * 1024,
});

export function findRepositoryRoot(cwd = process.cwd()) {
  try { return runGit(['rev-parse', '--show-toplevel'], cwd).trim(); } catch { return ''; }
}

export function shouldIsolateTask(input = '') {
  return /\b(code|coding|debug|debugging|repair|fix|test|testing|build|compile|package|implement|refactor|app|project|install dependencies)\b/i.test(String(input));
}

export function createIsolatedWorkspace(root = process.cwd()) {
  const repositoryRoot = findRepositoryRoot(root);
  if (!repositoryRoot) return { enabled: false, reason: 'No Git repository was found.' };
  const baseline = runGit(['rev-parse', 'HEAD'], repositoryRoot).trim();
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nova-fluid-work-'));
  try {
    runGit(['worktree', 'add', '--detach', dir, baseline], repositoryRoot);
  } catch (error) {
    try { fs.rmSync(dir, { recursive: true, force: true }); } catch {}
    return { enabled: false, reason: `Could not create isolated worktree: ${error.message}` };
  }
  return { enabled: true, root: repositoryRoot, sandbox: dir, baseline, id: randomUUID(), promoted: false };
}

const PROJECT_FIELDS = ['cwd', 'path', 'file', 'sourcePath', 'dir', 'project', 'dest'];
const PROJECT_TOOLS = new Set(['run_command', 'compile', 'compile_all', 'build_project', 'debug_run', 'verify', 'repro', 'write_file', 'edit_file', 'surgical_edit', 'apply_patch', 'read_file', 'list_dir', 'glob', 'search_files', 'git']);

function mapPath(value, state) {
  if (typeof value !== 'string' || !state?.enabled) return value;
  const root = path.resolve(state.root);
  const absolute = path.resolve(value);
  if (absolute === root) return state.sandbox;
  if (absolute.startsWith(root + path.sep)) return path.join(state.sandbox, path.relative(root, absolute));
  return value;
}

export function mapActionToIsolatedWorkspace(action, state) {
  if (!state?.enabled || !PROJECT_TOOLS.has(String(action?.tool || ''))) return action;
  const mapped = { ...action };
  for (const field of PROJECT_FIELDS) if (field in mapped) mapped[field] = mapPath(mapped[field], state);
  for (const field of ['cmd', 'command']) {
    if (typeof mapped[field] === 'string') mapped[field] = mapped[field].split(state.root).join(state.sandbox);
  }
  return mapped;
}

export function promoteIsolatedWorkspace(state) {
  if (!state?.enabled || state.promoted) return { ok: false, error: 'No isolated workspace is ready.' };
  try {
    try { runGit(['add', '-N', '--', '.'], state.sandbox); } catch {}
    const patch = runGit(['diff', '--binary', state.baseline], state.sandbox);
    if (!patch) return { ok: true, changed: false, files: [] };
    const changed = runGit(['diff', '--name-only', state.baseline], state.sandbox).split('\n').map(s => s.trim()).filter(Boolean);
    const patchFile = path.join(state.sandbox, `.nova-promote-${state.id}.patch`);
    fs.writeFileSync(patchFile, patch, { mode: 0o600 });
    try { execFileSync('git', ['apply', '--binary', patchFile], { cwd: state.root, stdio: ['ignore', 'pipe', 'pipe'] }); }
    finally { try { fs.rmSync(patchFile, { force: true }); } catch {} }
    state.promoted = true;
    return { ok: true, changed: true, files: changed };
  } catch (error) { return { ok: false, error: `Isolated changes were not applied: ${error.message}` }; }
}

export function discardIsolatedWorkspace(state) {
  if (!state?.enabled) return;
  try { runGit(['worktree', 'remove', '--force', state.sandbox], state.root); }
  catch { try { fs.rmSync(state.sandbox, { recursive: true, force: true }); } catch {} }
}

export function retainIsolatedWorkspace(state, reason = 'verification failed') {
  if (!state?.enabled) return { ok: false, error: 'No isolated workspace is available.' };
  const base = path.join(os.homedir(), '.nova-cli', 'isolated-failures');
  const destination = path.join(base, `${Date.now()}-${state.id}`);
  try {
    fs.mkdirSync(base, { recursive: true, mode: 0o700 });
    runGit(['worktree', 'move', state.sandbox, destination], state.root);
    fs.writeFileSync(path.join(destination, 'NOVA-ISOLATION-FAILURE.json'), JSON.stringify({ reason, baseline: state.baseline, createdAt: new Date().toISOString() }, null, 2), { mode: 0o600 });
    const entries = fs.readdirSync(base, { withFileTypes: true }).filter(e => e.isDirectory()).sort((a, b) => a.name.localeCompare(b.name));
    for (const old of entries.slice(0, Math.max(0, entries.length - 5))) {
      try { runGit(['worktree', 'remove', '--force', path.join(base, old.name)], state.root); } catch {}
    }
    return { ok: true, path: destination };
  } catch (error) { return { ok: false, error: error.message, path: state.sandbox }; }
}
