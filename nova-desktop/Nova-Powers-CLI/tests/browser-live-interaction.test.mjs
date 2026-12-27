import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { chmodSync, readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createServer } from 'node:https';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

test('real browser fills and clicks a local page, then verifies the resulting state', async () => {
  const profile = mkdtempSync(join(tmpdir(), 'nova-browser-test-'));
  const oldProfile = process.env.NOVA_BROWSER_PROFILE;
  const oldHeadless = process.env.NOVA_BROWSER_HEADLESS;
  process.env.NOVA_BROWSER_PROFILE = profile;
  process.env.NOVA_BROWSER_HEADLESS = 'true';
  const { SisterBrowser } = await import(`../nova-browser.mjs?live-test=${Date.now()}`);
  const html = '<!doctype html><title>Nova browser test</title><label>Name <input aria-label="Name"></label><button id="save">Save</button><output id="result"></output><script>document.querySelector("#save").onclick=()=>document.querySelector("output").textContent=document.querySelector("input").value</script>';
  try {
    const opened = await SisterBrowser.open(`data:text/html,${encodeURIComponent(html)}`, { engine: 'chromium' });
    assert.equal(opened.ok, true, opened.error);
    const filled = await SisterBrowser.fill('role=textbox[name="Name"]', 'interaction verified');
    assert.equal(filled.ok, true, filled.error);
    const clicked = await SisterBrowser.click('#save');
    assert.equal(clicked.ok, true, clicked.error);
    const result = await SisterBrowser.text('#result');
    assert.equal(result.output, 'interaction verified');

    const key = join(profile, 'self-signed.key');
    const cert = join(profile, 'self-signed.crt');
    execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', key, '-out', cert, '-days', '1', '-subj', '/CN=localhost'], { stdio: 'ignore' });
    chmodSync(key, 0o600);
    const server = createServer({ key: readFileSync(key), cert: readFileSync(cert) }, (_req, res) => res.end('<title>untrusted</title>'));
    await new Promise((resolve, reject) => server.once('error', reject).listen(0, '127.0.0.1', resolve));
    try {
      const untrusted = await SisterBrowser.open(`https://localhost:${server.address().port}/`);
      assert.equal(untrusted.ok, false, 'browser accepted an untrusted certificate');
      assert.match(untrusted.error || '', /cert|certificate|authority|ssl|secure/i);
    } finally {
      await new Promise(resolve => server.close(resolve));
    }
  } finally {
    await SisterBrowser.close();
    if (oldProfile === undefined) delete process.env.NOVA_BROWSER_PROFILE; else process.env.NOVA_BROWSER_PROFILE = oldProfile;
    if (oldHeadless === undefined) delete process.env.NOVA_BROWSER_HEADLESS; else process.env.NOVA_BROWSER_HEADLESS = oldHeadless;
    rmSync(profile, { recursive: true, force: true });
  }
});
