import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { NarrationSession, isWorkNarrationRequest, narrationSettingIntent } from '../src/narration.mjs';
import { saveSession } from '../src/session-store.mjs';

test('narration settings parse on and off commands', () => {
  assert.equal(narrationSettingIntent('turn live narration on'), true);
  assert.equal(narrationSettingIntent('narration off.'), false);
  assert.equal(narrationSettingIntent('build a page'), null);
});

test('narration is limited to build, coding, and debugging work', () => {
  assert.equal(isWorkNarrationRequest('what is the weather'), false);
  assert.equal(isWorkNarrationRequest('tell me a joke'), false);
  assert.equal(isWorkNarrationRequest('build a page'), true);
  assert.equal(isWorkNarrationRequest('debug the failed test'), true);
  assert.equal(isWorkNarrationRequest('open the browser'), false);
  assert.equal(isWorkNarrationRequest('use the computer to open Settings'), false);
  assert.equal(isWorkNarrationRequest('launch the app and debug it'), false);
});

test('quiet turns never enqueue introductory speech or interrupt replies', () => {
  const events = [];
  const session = new NarrationSession({ emit: event => events.push(event) });
  for (const text of ['what is the weather', 'open Safari']) {
    session.startTurn(text, { enabled: isWorkNarrationRequest(text) });
    session.onStep({type:'action', tool:'launch_app'});
    session.finishTurn({answer:'OK'});
  }
  assert.deepEqual(events, []);
  assert.deepEqual(session.snapshot().items, []);
  session.startTurn('build a page');
  assert.ok(events[0].speak);
});

test('a lookup speaks once on tool dispatch without reading private input', () => {
  const events=[];
  const session=new NarrationSession({emit:e=>events.push(e)});
  for(const request of ['Please look up my Android phone model using ADB','what is the weather','open the browser']){
    session.startTurn(request,{enabled:false});
    for(const tool of ['run_command','search_web','search_web']){
      session.onStep({type:'action',tool,input:{cmd:'private input'}});
    }
    session.finishTurn({answer:'OK'});
  }
  session.setEnabled(false);
  session.startTurn('weather',{enabled:false});
  session.onStep({type:'action',tool:'weather'});
  assert.deepEqual(events.map(e=>e.speak),['Let me check your phone.','Let me look that up.']);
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
  assert.equal(events.find(event => event.type === 'narration')?.confirmed, false);
  assert.ok(events.some(event => event.type === 'narration-update' && event.log.includes('building')));
  assert.ok(events.some(event => event.type === 'narration-update' && event.status === 'completed' && event.confirmed));
  assert.ok(saved.length > 0);
});

test('internal thinking is not shown or spoken', () => {
  const events = [];
  const session = new NarrationSession({ emit: event => events.push(event) });
  session.startTurn('build a page');
  const before = events.length;
  session.onStep({ type: 'phase', phase: 'thinking', round: 1, text: 'Thinking…' });
  session.onStep({ type: 'thought', text: 'Choose the next tool.' });
  assert.equal(events.length, before);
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

test('restores unfinished work as blocked and recoverable', () => {
  const session = new NarrationSession();
  session.restore({ enabled: true, items: [{ id: 'step-1', seq: 1, status: 'running', doing: 'Running a build.' }] });
  assert.equal(session.items[0].status, 'blocked');
  assert.match(session.items[0].error, /restarted/i);
  assert.match(session.items[0].next, /resume/i);
  assert.equal(session.current, null);
});

test('session writes merge fields and leave a valid complete JSON file', () => {
  const previous = process.env.NOVA_FLUID_SESSION_DIR;
  const root = mkdtempSync(join(tmpdir(), 'fluid-session-test-'));
  process.env.NOVA_FLUID_SESSION_DIR = root;
  try {
    saveSession({ messages: [{ role: 'user', content: 'hello' }] });
    saveSession({ narration: { enabled: true, items: [{ status: 'completed' }] } });
    const stored = JSON.parse(readFileSync(join(root, 'fluid-session.json'), 'utf8'));
    assert.equal(stored.messages[0].content, 'hello');
    assert.equal(stored.narration.items[0].status, 'completed');
  } finally {
    if (previous === undefined) delete process.env.NOVA_FLUID_SESSION_DIR;
    else process.env.NOVA_FLUID_SESSION_DIR = previous;
  }
});
