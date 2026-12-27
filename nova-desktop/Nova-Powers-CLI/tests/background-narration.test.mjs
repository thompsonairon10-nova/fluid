import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const renderer = readFileSync(new URL('../../build/approved/index.html', import.meta.url), 'utf8');
const worker = readFileSync(new URL('../../src/powers-worker.mjs', import.meta.url), 'utf8');
const overlay = readFileSync(new URL('../../tools/build-approved-with-narration.mjs', import.meta.url), 'utf8');

test('approved renderer stays protected and the narration overlay speaks events', () => {
  assert.match(renderer, /NOVA_LIVE_NARRATION_ENGINE_V1|Conversation between you and Powers/);
  assert.match(overlay, /function speakNarration\(text\)/);
  assert.match(overlay, /event\.type==='narration'\|\|event\.type==='narration-update'/);
  assert.match(overlay, /showNarration\(event\)/);
});

test('desktop worker forwards background narration events', () => {
  assert.match(worker, /__novaDesktopBackgroundNarration/);
  assert.match(worker, /emitWorkerEvent/);
  assert.match(worker, /event\?\.type === 'narration-update'/);
  assert.match(worker, /send\(\{ op: 'event', event \}\)/);
});

