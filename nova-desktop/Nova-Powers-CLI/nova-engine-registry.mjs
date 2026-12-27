#!/usr/bin/env node
/**
 * The desktop-side engine registry mirrors Nova CLI's 18-engine contract.
 * It is routing metadata, not a second implementation of any engine.  A job
 * receives the engines relevant to its objective and the existing Powers
 * tools remain the only execution path.
 */

const descriptors = [
  ['creative', 'Creative engine', 'generate_image, build_video, generate_document', /\b(design|creative|image|video|document|logo|art)\b/i],
  ['reasoning', 'Reasoning engine', 'agent, diagnose_error, audit_code', null],
  ['planning', 'Planning engine', 'plan, agent', null],
  ['codegen', 'Code generator', 'write_file, edit_file, surgical_edit, compile_all', /\b(code|coding|implement|refactor|repair|fix|edit|file)\b/i],
  ['tool_factory', 'Tool factory', 'evolve_tool, skill_factory, compose_skill, evolve_skill', /\b(tool|skill|engine|capabilit)\b/i],
  ['debugger', 'Debugger', 'debugger, debug_run, diagnose_error, parse_errors', /\b(debug|crash|error|failure|diagnos|log|test)\b/i],
  ['execution', 'Execution engine', 'run_command, process_manager, compile_all, verify', /\b(run|execute|command|build|compile|test|install|start|stop)\b/i],
  ['browser', 'Browser engine', 'browser, open_browser, search_web, web_fetch', /\b(browser|website|web|url|http|search|page)\b/i],
  ['screen', 'Screen engine', 'computer, read_window, shoulder_watch', /\b(screen|window|desktop|computer|app|click|screenshot)\b/i],
  ['api', 'API engine', 'remote, github, phone_link, droid_phone, search_resources', /\b(api|github|remote|network|connection|link|phone|android|adb|mcp)\b/i],
  ['memory', 'Memory engine', 'memory, project_learn, project_resume, last_run', null],
  ['learning', 'Learning engine', 'auto_learn, learn, search_skills, load_skill, harvest_to_skill', null],
  ['multi_agent', 'Multi-agent engine', 'agent, delegate, delegate_parallel, collective, adversarial_swarm, background_run', /\b(agent|delegate|parallel|swarm|team|background)\b/i],
  ['scheduler', 'Scheduler', 'background_run, background_jobs, process_manager', /\b(schedule|later|background|watch|monitor)\b/i],
  ['deployment', 'Deployment engine', 'app_forge, compile_all, verify, git, github', /\b(build|package|deploy|release|ship|publish|app)\b/i],
  ['recovery', 'Recovery engine', 'self_heal, rerun_last, recover, transaction, runtime_version', /\b(recover|retry|heal|blocked|wall|stuck|failed|failure|reset)\b/i],
  ['router', 'Model router', 'set_model, capabilities, agent', null],
  ['plugin', 'Plugin engine', 'list_skills, skill_registry, interaction, search_resources', /\b(skill|plugin|mcp|marketplace|interaction)\b/i],
].map(([id, title, route, trigger]) => Object.freeze({ id, title, route, trigger }));

export const ENGINE_REGISTRY = Object.freeze(descriptors);
export const ENGINE_IDS = Object.freeze(descriptors.map(item => item.id));

export function engineDescriptor(name) {
  const value = String(name || '').trim().toLowerCase().replace(/[- ]/g, '_');
  return ENGINE_REGISTRY.find(item => item.id === value) || null;
}

/**
 * Nova CLI always starts with planning/reasoning/model routing and learning;
 * the rest is selected by the job's words. Memory and recovery are included
 * for every real job because they preserve continuity and safe retry state.
 */
export function selectEnginePlan(objective = '', { mcpAvailable = true } = {}) {
  const text = String(objective || '').trim();
  const selected = new Set(['planning', 'reasoning', 'router', 'learning', 'memory', 'recovery']);
  for (const descriptor of ENGINE_REGISTRY) {
    if (descriptor.trigger?.test(text)) selected.add(descriptor.id);
  }
  if (mcpAvailable && /\b(mcp|resource|server|tool)\b/i.test(text)) selected.add('plugin');
  const engines = ENGINE_REGISTRY.filter(item => selected.has(item.id));
  const tools = [...new Set(engines.flatMap(item => item.route.split(', ')))];
  return {
    engines: engines.map(item => item.id),
    tools,
    mcp: mcpAvailable && (selected.has('api') || selected.has('plugin')),
    registrySize: ENGINE_REGISTRY.length,
  };
}

export function engineRegistryPrompt(objective = '') {
  const plan = selectEnginePlan(objective);
  return `ENGINE REGISTRY PLAN: ${plan.engines.join(', ')}. Relevant routes: ${plan.tools.join(', ')}. MCP route ${plan.mcp ? 'available when a relevant server/tool exists' : 'not required'}. Use the existing tools for these routes, skip unrelated engines, and report only engines that actually ran.`;
}

