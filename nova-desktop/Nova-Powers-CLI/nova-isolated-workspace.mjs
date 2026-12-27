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
