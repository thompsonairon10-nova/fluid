import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, existsSync, readFileSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const REAL_HOME = process.env.HOME;
const HOME = mkdtempSync(join(tmpdir(), 'nova-ui-harness-'));
process.env.NOVA_REAL_HOME = REAL_HOME;
process.env.HOME = HOME;
process.env.USERPROFILE = HOME;
process.env.NOVA_LINK_HOME = join(HOME, '.nova-cli');
process.env.NOVA_INTERACTION_DIR = join(HOME, '.nova-cli', 'interaction');
process.env.NOVA_INTERACTION_REGISTRY = join(HOME, '.nova-cli', 'interaction-registry.json');

const harness = await import('../nova-ui-harness.mjs');
const engine = await import('../nova-interaction.mjs');
const skillRegistry = await import('../nova-skill-registry.mjs');

test.after(() => {
  harness.resetUiHarnessSession();
  try { rmSync(HOME, { recursive: true, force: true }); } catch {}
});

const SETTINGS_XML = `<?xml version='1.0' encoding='UTF-8' standalone='yes' ?>
<hierarchy rotation="0">
  <node index="0" text="" resource-id="" class="android.widget.FrameLayout" package="com.android.settings" content-desc="" checkable="false" checked="false" clickable="false" enabled="true" focused="false" focusable="false" scrollable="false" long-clickable="false" password="false" selected="false" bounds="[0,0][1080,1920]">
    <node index="0" text="Network" resource-id="com.android.settings:id/title" class="android.widget.TextView" package="com.android.settings" content-desc="" checkable="false" checked="false" clickable="true" enabled="true" focused="false" focusable="true" scrollable="false" long-clickable="false" password="false" selected="false" bounds="[40,200][1040,280]" />
    <node index="1" text="Display" resource-id="com.android.settings:id/title" class="android.widget.TextView" package="com.android.settings" content-desc="" checkable="false" checked="false" clickable="true" enabled="true" focused="false" focusable="true" scrollable="false" long-clickable="false" password="false" selected="false" bounds="[40,300][1040,380]" />
    <node index="2" text="" resource-id="com.android.settings:id/search" class="android.widget.EditText" package="com.android.settings" content-desc="Search" checkable="false" checked="false" clickable="true" enabled="true" focused="true" focusable="true" scrollable="false" long-clickable="false" password="false" selected="false" bounds="[40,80][1040,160]" />
  </node>
</hierarchy>`;

const DISPLAY_XML = SETTINGS_XML.replace('package="com.android.settings"', 'package="com.android.settings"').replace(
  '</hierarchy>',
  `    <node index="3" text="Brightness" resource-id="com.android.settings:id/brightness" class="android.widget.TextView" package="com.android.settings" content-desc="" checkable="false" checked="false" clickable="true" enabled="true" focused="false" focusable="true" scrollable="false" long-clickable="false" password="false" selected="false" bounds="[40,400][1040,480]" />
  </node>
</hierarchy>`,
).replace('</node>\n</hierarchy>', '</hierarchy>');

function fakeDevice() {
  let xml = SETTINGS_XML;
  let displayId = 0;
  const log = [];
  return {
    serial: 'fake-device',
    log,
    async props() {
      return { sdk: 34, manufacturer: 'Google', brand: 'google', product: 'sdk_gphone64', display: 'sdk', width: 1080, height: 1920, density: 420, properties: {} };
    },
    async createDisplay() {
      displayId = 7;
      return { ok: true, displayId, trusted: true, width: 1080, height: 1920, taskScoped: true, daemon: false };
    },
    async perceive() {
      return harness.parseUiDump(xml, { displayId, width: 1080, height: 1920 });
    },
    async dump() { return { ok: true, xml }; },
    async act({ action, target }) {
      log.push({ action, target: target?.name || null });
      if (action === 'tap' && target?.name === 'Display') xml = DISPLAY_XML.includes('Brightness') ? DISPLAY_XML : SETTINGS_XML.replace('Display', 'Brightness');
      if (action === 'tap' && target?.name === 'Display') {
        xml = SETTINGS_XML.replace(
          'bounds="[40,300][1040,380]" />',
          'bounds="[40,300][1040,380]" />\n    <node index="3" text="Brightness" resource-id="com.android.settings:id/brightness" class="android.widget.TextView" package="com.android.settings" content-desc="" checkable="false" checked="false" clickable="true" enabled="true" focused="false" focusable="true" scrollable="false" long-clickable="false" password="false" selected="false" bounds="[40,400][1040,480]" />',
        );
      }
      if (action === 'type' || action === 'text') {
        xml = xml.replace('content-desc="Search"', 'text="wifi" content-desc="Search"');
      }
      return { ok: true };
    },
    async preview({ displayId: id }) {
      return { ok: true, displayId: id, shortSideLimit: 360, simulated: true };
    },
    async launch(packageName, id) {
      log.push({ action: 'launch', packageName, displayId: id });
      return { ok: true, packageName, displayId: id };
    },
    async moveTask(id, toMain) {
      log.push({ action: 'move', id, toMain });
      return { ok: true, displayId: toMain ? 0 : id };
    },
  };
}

test('display flags match Mika trusted and untrusted masks', () => {
  const trusted = harness.displayFlags(34, true, false);
  const untrusted = harness.displayFlags(34, false, false);
  assert.equal(trusted & (1 << 0), 1 << 0);
  assert.equal(trusted & (1 << 14), 1 << 14);
  assert.equal(trusted & (1 << 16), 1 << 16);
  assert.equal(untrusted & (1 << 10), 0);
  assert.equal(untrusted & (1 << 14), 0);
});

test('semantic perception parses a UI dump into named elements', () => {
  const snap = harness.parseUiDump(SETTINGS_XML, { width: 1080, height: 1920 });
  assert.equal(snap.packageName, 'com.android.settings');
  assert.ok(snap.elements.some(el => el.name === 'Network' && el.clickable));
  assert.ok(snap.elements.some(el => el.role === 'textbox' && el.focused));
  assert.equal(harness.diagnoseScreen(snap).state, 'normal');
});

test('password and payment screens require a human', () => {
  const password = harness.parseUiDump(SETTINGS_XML.replace('password="false" selected="false" bounds="[40,80]', 'password="true" selected="false" bounds="[40,80]'));
  assert.equal(harness.diagnoseScreen(password).state, 'needs_human');
  const pay = harness.parseUiDump(SETTINGS_XML.replace('text="Network"', 'text="Confirm payment"'));
  assert.equal(harness.diagnoseScreen(pay).takeoverReason, 'payment');
});

test('action effect classifies a major screen change as done', () => {
  const before = harness.parseUiDump(SETTINGS_XML);
  const after = harness.parseUiDump(SETTINGS_XML.replace('text="Network"', 'text="Internet"').replace('text="Display"', 'text="Sound"').replace('content-desc="Search"', 'content-desc="Find"'));
  const effect = harness.classifyEffect(before, after);
  assert.ok(['done', 'small_change'].includes(effect.kind));
  const same = harness.classifyEffect(before, before);
  assert.equal(same.kind, 'no_effect');
});

test('device compatibility reports Android limits and vendor family', () => {
  const samsung = harness.checkDeviceCompat({
    sdk: 34, manufacturer: 'samsung', brand: 'samsung', product: 'a16',
    properties: { 'ro.build.version.oneui': '60101' }, targetSdk: 28,
  });
  assert.equal(samsung.profile.family, 'Samsung');
  assert.equal(samsung.profile.skin, 'One UI');
  assert.equal(samsung.canVirtualDisplay, true);
  assert.equal(samsung.canOwnFocus, true);
  const old = harness.checkDeviceCompat({ sdk: 28, manufacturer: 'Google', targetSdk: 28 });
  assert.equal(old.canVirtualDisplay, false);
  assert.ok(old.restrictions.some(item => /Android 12/.test(item)));
});

test('fake device exercises display, launch, perceive, act, verify, preview, takeover, replay, checkpoint, recover, and skills', async () => {
  harness.resetUiHarnessSession();
  const device = fakeDevice();
  const opts = { device };

  const display = await harness.runUiHarness({ action: 'ui-display', background: true }, opts);
  assert.equal(display.ok, true);
  assert.equal(display.displayId, 7);
  assert.equal(display.daemon, false);

  const launched = await harness.runUiHarness({ action: 'ui-launch', packageName: 'com.android.settings', background: true }, opts);
  assert.equal(launched.ok, true);
  assert.equal(launched.displayId, 7);

  const perceived = await harness.runUiHarness({ action: 'ui-perceive' }, opts);
  assert.equal(perceived.ok, true);
  assert.ok(perceived.snapshot.elements.some(el => el.name === 'Display'));

  const acted = await harness.runUiHarness({ action: 'ui-act', uiAction: 'tap', target: 'Display' }, opts);
  assert.equal(acted.effect.kind === 'no_effect', false);
  assert.ok(acted.snapshot.elements.some(el => el.name === 'Brightness'));

  const verified = await harness.runUiHarness({ action: 'ui-verify', expect: { packageName: 'com.android.settings', text: 'Brightness' } }, opts);
  assert.equal(verified.ok, true);

  const preview = await harness.runUiHarness({ action: 'ui-preview' }, opts);
  assert.equal(preview.ok, true);
  assert.equal(preview.shortSideLimit, 360);

  const route = harness.rememberRoute({
    template: 'open display settings',
    packages: ['com.android.settings'],
    steps: [{
      tool: 'tap',
      target: harness.makeSelector(perceived.snapshot, perceived.snapshot.elements.find(el => el.name === 'Display')),
      before: { packageName: 'com.android.settings', texts: harness.anchorTexts(perceived.snapshot).slice(0, 3) },
    }],
  });
  const replayed = harness.replayRoute(route, [perceived.snapshot], { execute: false });
  assert.equal(replayed.ok, true);

  const checkpoint = await harness.runUiHarness({ action: 'ui-checkpoint', goal: 'open display settings', snapshot: acted.snapshot, remaining: [] }, opts);
  assert.equal(checkpoint.ok, true);
  const resumed = await harness.runUiHarness({ action: 'ui-resume', id: checkpoint.checkpoint.id }, opts);
  assert.equal(resumed.ok, true);

  const recovered = harness.recoverUiFailure({ effect: { kind: 'no_effect' }, snapshot: perceived.snapshot });
  assert.equal(recovered.strategy, 'retarget');

  const saved = harness.saveUiSkill({ name: 'settings-display', packageName: 'com.android.settings', markdown: '# Display', routeId: route.id });
  assert.equal(saved.ok, true);
  assert.equal(harness.matchUiSkill('open settings-display', 'com.android.settings').matches.length, 1);

  const takeover = await harness.runUiHarness({ action: 'ui-takeover', reason: 'payment' }, opts);
  assert.equal(takeover.state, 'manual');
  const blocked = await harness.runUiHarness({ action: 'ui-act', uiAction: 'tap', target: 'Network' }, opts);
  assert.equal(blocked.ok, false);
  const handed = await harness.runUiHarness({ action: 'ui-handback' }, opts);
  assert.equal(handed.state, 'automatic');
  assert.equal(handed.rereadRequired, true);
});

test('checkpoint resume rejects a different screen inside the same app', () => {
  const original = harness.parseUiDump(SETTINGS_XML);
  const checkpoint = harness.saveCheckpoint({ goal: 'open display settings', snapshot: original, remaining: ['tap Display'] });
  const differentScreen = harness.parseUiDump(SETTINGS_XML.replace('text="Network"', 'text="Other screen"').replace('text="Display"', 'text="Other control"'));
  const resumed = harness.resumeCheckpoint(checkpoint.checkpoint.id, differentScreen);
  assert.equal(resumed.ok, false);
  assert.match(resumed.error, /screen anchors/);
});

test('UI checkpoint files and their parent directory are private', () => {
  const snapshot = harness.parseUiDump(SETTINGS_XML);
  const checkpoint = harness.saveCheckpoint({ goal: 'open display settings', snapshot, remaining: [] });
  const dir = join(HOME, '.nova-cli', 'interaction', 'ui-harness');
  const path = join(dir, 'checkpoints', `${checkpoint.checkpoint.id}.json`);
  assert.equal(statSync(path).mode & 0o077, 0);
  assert.equal(statSync(dir).mode & 0o077, 0);
});

test('checkpoint identifiers cannot escape the private harness folder', () => {
  const rejected = harness.saveCheckpoint({ id: '../../escaped', goal: 'do not write outside' });
  assert.equal(rejected.ok, false);
  assert.equal(harness.loadCheckpoint('../../escaped').ok, false);
});

test('verified UI actions create reusable skills without recording task or typed secrets', async () => {
  harness.resetUiHarnessSession();
  const device = fakeDevice();
  const learned = await harness.runUiHarness({
    action: 'ui-act', uiAction: 'tap', target: 'Display',
    objective: 'open settings, code 123456, private.user@example.com', preview: false,
  }, { device });
  assert.equal(learned.learnedSkill?.status, 'trial');
  assert.equal(learned.learnedSkill?.registryRegistered, true, learned.learnedSkill?.registryError);
  assert.equal(learned.learnedSkill?.verified, false);
  assert.ok(harness.matchUiSkill('tap Display in com.android.settings', 'com.android.settings').matches.length > 0);
  assert.equal(skillRegistry.getSkill('tap-display-in-com.android.settings')?.verified, false);
  assert.equal(skillRegistry.getSkill('tap-display-in-com.android.settings')?.active, false);
  const typed = await harness.runUiHarness({ action: 'ui-act', uiAction: 'type', target: 'Search', value: 'do not save this 987654' }, { device });
  assert.equal(typed.learnedSkill, null);
  const route = harness.matchRoute('tap Display in com.android.settings', 'com.android.settings');
  const replayed = await engine.runInteraction({ action: 'ui-replay', route }, { device: fakeDevice() });
  assert.equal(replayed.ok, true, replayed.error);
  assert.equal(replayed.learnedSkill?.registryPromoted, true);
  assert.equal(skillRegistry.getSkill('tap-display-in-com.android.settings')?.verified, true);
  assert.equal(skillRegistry.getSkill('tap-display-in-com.android.settings')?.active, true);
  const stored = readFileSync(join(HOME, '.nova-cli', 'interaction', 'ui-harness', 'ui-skills.json'), 'utf8');
  assert.doesNotMatch(stored, /123456|987654|private\.user@example\.com|do not save this/);
});

test('automatic UI learning preserves an existing verified registry skill', async () => {
  harness.resetUiHarnessSession();
  const existing = skillRegistry.upsertSkill({
    name: 'tap-display-in-com.android.settings',
    description: 'Owner-reviewed display route',
    implementation: { kind: 'ui-route', routeId: 'owner-reviewed-route' },
    verified: true,
    active: true,
    permissions: ['adb-ui-interaction'],
  });
  assert.equal(existing.ok, true);
  const learned = await harness.runUiHarness({
    action: 'ui-act', uiAction: 'tap', target: 'Display', preview: false,
  }, { device: fakeDevice() });
  assert.equal(learned.learnedSkill, null);
  const preserved = skillRegistry.getSkill('tap-display-in-com.android.settings');
  assert.equal(preserved.implementation.routeId, 'owner-reviewed-route');
  assert.equal(preserved.verified, true);
  assert.equal(preserved.active, true);
});

test('UI replay performs each saved action and verifies the result', async () => {
  harness.resetUiHarnessSession();
  const device = fakeDevice();
  const before = await device.perceive();
  const target = before.elements.find(el => el.name === 'Display');
  const route = harness.rememberRoute({
    template: 'open display settings',
    packages: ['com.android.settings'],
    steps: [{
      tool: 'tap',
      target: harness.makeSelector(before, target),
      before: { packageName: 'com.android.settings', texts: harness.anchorTexts(before).slice(0, 3) },
    }],
  });
  const replayed = await engine.runInteraction({ action: 'ui-replay', route }, { device });
  assert.equal(replayed.ok, true, replayed.error);
  assert.equal(replayed.executed, true);
  assert.equal(replayed.done, 1);
  assert.deepEqual(device.log.map(item => item.action), ['tap']);
});

test('UI actions share the single interaction worker', async () => {
  harness.resetUiHarnessSession();
  let entered;
  let unblock;
  const inside = new Promise(resolve => { entered = resolve; });
  const hold = new Promise(resolve => { unblock = resolve; });
  const device = {
    serial: 'fake-device',
    async perceive() {
      entered();
      await hold;
      return harness.parseUiDump(SETTINGS_XML);
    },
  };
  const active = engine.runInteraction({ action: 'ui-perceive' }, { device });
  await inside;
  const blocked = await engine.runInteraction({ action: 'ui-perceive' }, { device });
  assert.equal(blocked.state, 'BLOCKED');
  unblock();
  const completed = await active;
  assert.equal(completed.ok, true);
});

test('status separates display source presence from a live device result', async () => {
  harness.resetUiHarnessSession();
  const result = await engine.runInteraction({ action: 'ui-display' }, {
    device: { serial: 'fake-device', async createDisplay() { return { ok: false, error: 'helper stopped before display creation' }; } },
  });
  assert.equal(result.ok, false);
  const status = harness.uiHarnessStatus();
  assert.equal(status.helpers.displaySource, true);
  assert.equal(status.runtimeEvidence.backgroundDisplay.state, 'blocked');
  assert.match(status.runtimeEvidence.backgroundDisplay.error, /helper stopped/);
  const started = await engine.runInteraction({ action: 'ui-display' }, {
    device: { serial: 'fake-device', async createDisplay() { return { ok: true, displayId: 42 }; } },
  });
  assert.equal(started.ok, true);
  assert.equal(harness.uiHarnessStatus().runtimeEvidence.backgroundDisplay.state, 'running');
  harness.releaseBackgroundDisplay();
  assert.equal(harness.uiHarnessStatus().runtimeEvidence.backgroundDisplay.state, 'released');
});

test('interaction engine selects and runs the UI harness without a second worker', async () => {
  assert.equal(engine.selectMethod({ objective: 'open a background virtual display and tap Display' }).method, 'ui-harness');
  assert.equal(engine.selectMethod({ objective: 'tap the android screen' }).method, 'native-accessibility');
  const status = await engine.runInteraction({ action: 'ui-status' });
  assert.equal(status.ok, true);
  assert.equal(status.capabilities.semanticScreenPerception, true);
  const perceived = await engine.runInteraction({ action: 'ui-perceive', xml: SETTINGS_XML });
  assert.equal(perceived.ok, true);
  assert.equal(perceived.snapshot.packageName, 'com.android.settings');
});

test('helpers compile against the Android platform jar', () => {
  const compiled = harness.ensureHelpers();
  assert.equal(compiled.ok, true, compiled.error);
  assert.equal(existsSync(compiled.displayJar), true);
  assert.equal(existsSync(compiled.inspectJar), true);
  assert.match(readFileSync(join(HOME, '.nova-cli', 'interaction', 'ui-harness', 'helpers', 'helpers.json'), 'utf8'), /fingerprint/);
  assert.equal(harness.ensureHelpers().reused, true);
});

test('Apache attribution files are present', () => {
  const notice = readFileSync(new URL('../third_party/mika/NOTICE', import.meta.url), 'utf8');
  const license = readFileSync(new URL('../third_party/mika/LICENSE', import.meta.url), 'utf8');
  assert.match(notice, /Copyright 2026 wangzan101/);
  assert.match(license, /Apache License/);
});
