import test from 'node:test';
import assert from 'node:assert/strict';
import { runReverseTask } from '../nova-reverse.mjs';
import { discoverBackends, refreshBackendDiscovery } from '../nova-reverse-backend-verify.mjs';
import { selectBackend, checkCompatibility, getBackendStatus } from '../nova-reverse-selection.mjs';

test('reverse backend inventory reports actual installed and unavailable states', () => {
  const backends = refreshBackendDiscovery();
  assert.ok(backends.length >= 13, 'all supported Mac/Linux reverse backends must remain discoverable');
  assert.equal(backends.some(item => ['dnspy', 'pe-bear', 'x64dbg'].includes(item.id)), false,
    'Windows-only reverse tools are not part of the Nova Desktop runtime');
  for (const backend of backends) {
    assert.ok(['verified', 'installed', 'unavailable', 'unsupported', 'license-required'].includes(backend.status), backend.id);
    if (backend.status === 'verified') assert.ok(backend.version, `${backend.id} is verified only with version evidence`);
  }
  const unavailable = backends.find(item => ['unavailable', 'unsupported'].includes(item.status));
  assert.ok(unavailable, 'this machine should expose at least one unavailable or unsupported backend');
  assert.equal(getBackendStatus(unavailable.id).status, unavailable.status);
  assert.equal(checkCompatibility(unavailable.id, 'executable', 'inspect').compatible, false);
});

test('selection uses a present backend or explicitly reports no available backend', () => {
  const inventory = discoverBackends();
  const expected = inventory.find(item => ['die', 'rea'].includes(item.id) && ['verified', 'installed'].includes(item.status));
  const selection = selectBackend('unknown', process.platform, process.arch, 'identify');
  if (expected) {
    assert.ok(selection.selected);
    assert.ok(['die', 'rea'].includes(selection.selected));
    assert.ok(['verified', 'installed'].includes(selection.backend.status));
  } else {
    assert.equal(selection.selected, null);
    assert.match(selection.reason, /No available backend/);
    assert.ok(selection.alternatives.some(item => ['unavailable', 'unsupported'].includes(item.status)));
  }
});

test('unsupported operation never gets falsely assigned a backend', () => {
  const selection = selectBackend('executable', process.platform, process.arch, 'not-a-supported-operation');
  assert.equal(selection.selected, null);
  assert.equal(selection.backend, null);
});

test('read-only identification completes with evidence when a backend is installed', async () => {
  const result = await runReverseTask('identify', process.execPath);
  assert.equal(result.results.length, 1);
  const evidence = result.results[0].evidence;
  const identifyBackend = ['die', 'rea'].some(id => ['verified', 'installed'].includes(getBackendStatus(id)?.status));
  assert.equal(evidence.state, identifyBackend ? 'PASS' : 'UNSUPPORTED');
  if (identifyBackend) assert.ok(evidence.backend && evidence.backend !== 'none');
  else assert.ok(evidence.blockers?.length);
});
