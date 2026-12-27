import test from 'node:test';
import assert from 'node:assert/strict';
import { ENGINE_IDS, ENGINE_REGISTRY, selectEnginePlan, engineDescriptor } from '../nova-engine-registry.mjs';

test('desktop registry keeps the core routes and named subsystem adapters', () => {
  assert.equal(ENGINE_REGISTRY.length, 44);
  assert.deepEqual(ENGINE_IDS.slice(0, 18), [
    'creative', 'reasoning', 'planning', 'codegen', 'tool_factory', 'debugger',
    'execution', 'browser', 'screen', 'api', 'memory', 'learning', 'multi_agent',
    'scheduler', 'deployment', 'recovery', 'router', 'plugin',
  ]);
  for (const id of [
    'universal_interaction', 'native_ui_harness', 'reverse_engineering', 'grandmaster',
    'gods_eye', 'omega', 'adaptive_rag', 'cli_build', 'autonomous_skill_factory',
    'ambient_daemon', 'recursive_evolution', 'adversarial_swarm', 'shared_consciousness',
    'chromium', 'firefox', 'webkit', 'chrome', 'edge', 'brave', 'system_firefox',
    'sister_building', 'sister_debugging', 'sister_coding', 'sister_cloning', 'sister_reverse',
    'argos_atlas',
  ]) assert.equal(ENGINE_IDS.includes(id), true, `missing ${id}`);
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

