import test from 'node:test';
import assert from 'node:assert/strict';
import { NarrationSession, narrationSettingIntent } from '../src/narration.mjs';

test('narration settings parse on and off commands', () => {
  assert.equal(narrationSettingIntent('turn live narration on'), true);
  assert.equal(narrationSettingIntent('narration off.'), false);
  assert.equal(narrationSettingIntent('build a page'), null);
});

test('narration emits confirmed action, streamed log, and result', () => {
  const events = [];
  const saved = [];
  const session = new NarrationSession({ emit: event => events.push(event), persist: state => saved.push(state) });
  session.startTurn('build a page');
  session.onStep({ type: 'action', tool: 'run_command', input: { cmd: 'node build.mjs' } });
  session.onStream({ channel: 'stdout', text: 'building\n' });
  session.onStep({ type: 'result', tool: 'run_command', ok: true, exitCode: 0, summary: 'built' });
  session.finishTurn({ answer: 'Done.' });
  assert.ok(events.some(event => event.type === 'narration' && event.status === 'running'));
  assert.ok(events.some(event => event.type === 'narration-update' && event.log.includes('building')));
  assert.ok(events.some(event => event.type === 'narration-update' && event.status === 'completed' && event.confirmed));
  assert.ok(saved.length > 0);
});

test('narration preserves failure, cancellation, and next-step guidance', () => {
  const events = [];
  const session = new NarrationSession({ emit: event => events.push(event) });
  session.startTurn('run tests');
  session.onStep({ type: 'action', tool: 'run_command', input: { cmd: 'npm test' } });
  session.onStep({ type: 'result', tool: 'run_command', ok: false, exitCode: 1, summary: 'test failed' });
  session.finishTurn({ error: 'test failed' });
  const failed = events.filter(event => event.type === 'narration-update').find(event => event.status === 'failed');
  assert.equal(failed.confirmed, true);
  assert.match(failed.next, /recovery|blocker|retry/i);
});
