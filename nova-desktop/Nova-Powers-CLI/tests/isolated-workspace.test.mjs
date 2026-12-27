import test from 'node:test';
import assert from 'node:assert/strict';
import { shouldIsolateTask } from '../nova-isolated-workspace.mjs';

test('coding and build tasks use isolated workspaces', () => {
  assert.equal(shouldIsolateTask('debug and fix the build'), true);
  assert.equal(shouldIsolateTask('implement the feature and run tests'), true);
  assert.equal(shouldIsolateTask('what time is it'), false);
  assert.equal(shouldIsolateTask('check phone pairing status'), false);
});
