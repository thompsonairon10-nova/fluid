import test from 'node:test';
import assert from 'node:assert/strict';
import { ENGINE_IDS, ENGINE_REGISTRY, selectEnginePlan, engineDescriptor } from '../nova-engine-registry.mjs';

test('desktop registry mirrors Nova CLI 18 named engines', () => {
  assert.equal(ENGINE_REGISTRY.length, 18);
  assert.deepEqual(ENGINE_IDS, [
    'creative', 'reasoning', 'planning', 'codegen', 'tool_factory', 'debugger',
    'execution', 'browser', 'screen', 'api', 'memory', 'learning', 'multi_agent',
    'scheduler', 'deployment', 'recovery', 'router', 'plugin',
  ]);
  assert.equal(engineDescriptor('tool-factory').id, 'tool_factory');
});

test('engine routing selects the relevant registry routes and MCP when needed', () => {
  const build = selectEnginePlan('build and test this app, recover from failures');
  assert.deepEqual(build.engines.slice(0, 6), ['reasoning', 'planning', 'debugger', 'execution', 'screen', 'memory']);
  assert.equal(build.engines.includes('deployment'), true);
  assert.equal(build.engines.includes('recovery'), true);
  assert.equal(build.engines.includes('codegen'), false);

  const phone = selectEnginePlan('inspect the ADB phone connection and use MCP resources');
  assert.equal(phone.engines.includes('api'), true);
  assert.equal(phone.engines.includes('plugin'), true);
  assert.equal(phone.mcp, true);
});

