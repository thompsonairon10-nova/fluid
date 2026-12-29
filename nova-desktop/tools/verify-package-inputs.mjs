import { readFile, stat } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { homedir } from 'node:os';
import { requireFile, verifyPinnedManifest, verifyCanonicalCliBinding, selectRenderer, TOOLCHAIN } from './build-contract.mjs';
try {
 const root=resolve('.');
 const manifest=JSON.parse(await readFile(join(root,'package.json'),'utf8'));
 const lock=JSON.parse(await readFile(join(root,'package-lock.json'),'utf8'));
 verifyPinnedManifest(manifest,lock);
 for(const f of ['src/main.mjs','src/preload.cjs','src/embedded-powers.mjs','src/embedded-powers-runtime.mjs','src/virtualbox-desktop.mjs','src/virtualbox-vm-input.py','src/powers-cli-root.mjs','src/powers-worker.mjs','src/node-bin.mjs','src/voice.mjs','src/native-probe.swift','powers/desktop-health.mjs','powers/nova-powers.mjs','Nova-Powers-CLI/package.json','Nova-Powers-CLI/package-lock.json','Nova-Powers-CLI/nova-powers.mjs','Nova-Powers-CLI/nova-mind.mjs','Nova-Powers-CLI/nova-tools.mjs','Nova-Powers-CLI/nova-browser.mjs','Nova-Powers-CLI/nova-node-exec.mjs'])await requireFile(join(root,f));
 const canonicalCliRoot=resolve(process.env.NOVA_POWERS_ROOT||join(homedir(),'Nova-Powers-CLI'));
 await verifyCanonicalCliBinding({cliRoot:canonicalCliRoot,runtimeRoot:join(root,'powers')});
 try{await stat(join(root,'assets/NOVA.icns'));}catch(e){if(e.code!=='ENOENT')throw e;await requireFile(join(root,'assets/NOVA-original.jpeg.b64'));}
 const renderer=await selectRenderer(root);
 console.log(JSON.stringify({status:'PASS_INPUTS_ONLY',renderer:renderer.digest,toolchain:TOOLCHAIN},null,2));
} catch(e) { console.error(e.message); process.exitCode=1; }
