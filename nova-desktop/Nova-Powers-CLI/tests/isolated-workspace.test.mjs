import test from 'node:test';
import assert from 'node:assert/strict';
import { mapActionToIsolatedWorkspace, shouldIsolateTask } from '../nova-isolated-workspace.mjs';

test('coding and build tasks use isolated workspaces', () => {
  assert.equal(shouldIsolateTask('debug and fix the build'), true);
  assert.equal(shouldIsolateTask('implement the feature and run tests'), true);
  assert.equal(shouldIsolateTask('what time is it'), false);
  assert.equal(shouldIsolateTask('check phone pairing status'), false);
});

test('project paths and commands are redirected but phone and pairing actions are untouched', () => {
  const state = { enabled: true, root: '/repo', sandbox: '/tmp/work' };
  const mapped = mapActionToIsolatedWorkspace({ tool: 'run_command', cwd: '/repo/nova-desktop', cmd: 'npm test --prefix /repo/nova-desktop' }, state);
  assert.equal(mapped.cwd, '/tmp/work/nova-desktop');
  assert.equal(mapped.cmd, 'npm test --prefix /tmp/work/nova-desktop');
  const phone = { tool: 'phone_link', action: 'status', cwd: '/repo' };
  assert.deepEqual(mapActionToIsolatedWorkspace(phone, state), phone);
});
