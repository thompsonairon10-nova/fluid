import test from 'node:test';
import assert from 'node:assert/strict';
import { isFastReadOnlyQuestion } from '../nova-powers.mjs';

test('simple questions use the fast conversational lane', () => {
  assert.equal(isFastReadOnlyQuestion("What's the weather like?"), true);
  assert.equal(isFastReadOnlyQuestion('What time is it?'), true);
  assert.equal(isFastReadOnlyQuestion('Explain what this word means'), true);
});

test('real work stays on the full verified workflow', () => {
  for (const text of ['build this app', 'fix the crash', 'read file ./app.mjs', 'check ADB pairing']) {
    assert.equal(isFastReadOnlyQuestion(text), false, text);
  }
});

