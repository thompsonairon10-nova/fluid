import test from 'node:test';
import assert from 'node:assert/strict';
import { runAutomaticWorkaround, shouldAttemptAutomaticWorkaround } from '../nova-auto-recovery.mjs';

test('automatic workaround is bounded and eligible only for recoverable walls', () => {
  assert.equal(shouldAttemptAutomaticWorkaround({ attempts: 0, recoveryAction: 'block', input: 'count words', canHandle: true }), true);
  assert.equal(shouldAttemptAutomaticWorkaround({ attempts: 1, recoveryAction: 'block', input: 'count words', canHandle: true }), false);
  assert.equal(shouldAttemptAutomaticWorkaround({ attempts: 0, recoveryAction: 'block', input: 'needs approval', canHandle: true }), false);
  assert.equal(shouldAttemptAutomaticWorkaround({ attempts: 0, recoveryAction: 'block', input: 'count words', canHandle: false }), false);
});

test('automatic workaround creates or reuses a skill, reports real result, and speaks next step through events', async () => {
  const events = [];
  const result = await runAutomaticWorkaround({
    objective: 'count words in this text', attempts: 0, recoveryAction: 'switch', canHandle: true,
    onStep: event => events.push(event),
    runSkillFactory: async request => ({ ok: true, state: 'COMPLETED', created: true, skill: { name: 'word-count' }, evidence: { ok: true, output: '3' }, request }),
  });
  assert.equal(result.attempted, true);
  assert.equal(result.ok, true);
  assert.deepEqual(events.map(event => event.status), ['running', 'completed']);
  assert.equal(events[1].next, 'Resume the original task from the preserved state.');
});

test('approval and cancellation blockers never invoke the skill factory', async () => {
  let calls = 0;
  const result = await runAutomaticWorkaround({
    objective: 'needs approval to continue', attempts: 0, recoveryAction: 'block', canHandle: true,
    runSkillFactory: async () => { calls++; return { ok: true, evidence: { ok: true } }; },
  });
  assert.equal(result.attempted, false);
  assert.equal(calls, 0);
});
