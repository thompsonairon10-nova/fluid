import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { resolveNodeBinary, workerEnv } from '../src/node-bin.mjs';
import { nodeExecutable } from '../Nova-Powers-CLI/nova-node-exec.mjs';

test('resolved node is not the Electron GUI binary', () => {
  const bin = resolveNodeBinary();
  assert.equal(/Powers Liquid Classic Rain$/.test(bin), false);
  const probe = spawnSync(bin, ['-p', 'process.versions.electron||"node"'], { encoding: 'utf8', timeout: 5000 });
  assert.equal(probe.status, 0);
  assert.match(probe.stdout, /node/);
});

test('CLI node helper matches a real node', () => {
  const bin = nodeExecutable();
  const probe = spawnSync(bin, ['--check', new URL('../src/node-bin.mjs', import.meta.url).pathname], { encoding: 'utf8', timeout: 5000 });
  assert.equal(probe.status, 0);
});

test('worker env exposes node on PATH', () => {
  const env = workerEnv({ PATH: '/usr/bin:/bin' });
  assert.ok(env.NOVA_NODE_BIN);
  assert.match(env.PATH, /node|\.local\/bin|\/usr\/bin/);
});
