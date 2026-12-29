import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, mkdtemp, writeFile, rm } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {verifyPinnedManifest,verifyRenderer,verifyPackagedRenderer,verifyCliEngineRegistry,verifyCanonicalCliBinding,sha256,safeRelativePath,APPROVED_RENDERER_SHA256,APPROVED_PACKAGED_RENDERER_SHA256,REJECTED_RENDERER_SHA256} from './build-contract.mjs';

test('build dependencies pinned and lockfile exact',async()=>{
 verifyPinnedManifest(JSON.parse(await readFile('package.json','utf8')),JSON.parse(await readFile('package-lock.json','utf8')));
});
test('rejects unapproved or altered renderer',async()=>{
 const d=await mkdtemp(join(tmpdir(),'nova-test-'));
 try{const p=join(d,'index.html');await writeFile(p,'<!doctype html><body>Not the owner-approved renderer</body>');
 await assert.rejects(verifyRenderer(p),/Renderer checksum mismatch/);}
 finally{await rm(d,{recursive:true,force:true});}
});
test('renderer inline scripts match the restrictive CSP hashes',async()=>{
 const html=await readFile('build/web/index.html','utf8');
 const directive=html.match(/script-src\s+([^;"]+)/)?.[1]||'';
 const scripts=[...html.matchAll(/<script\b(?![^>]*\bsrc\s*=)[^>]*>([\s\S]*?)<\/script>/gi)];
 assert.ok(scripts.length,'renderer has inline scripts');
 for(const [,source] of scripts){
  const hash=`'sha256-${createHash('sha256').update(source,'utf8').digest('base64')}'`;
  assert.ok(directive.includes(hash),`CSP authorizes inline script ${hash}`);
 }
});
test('packaged renderer is pinned to the exact approved output',async()=>{
 const result=await verifyPackagedRenderer('build/web/index.html');
 assert.equal(result.digest,APPROVED_PACKAGED_RENDERER_SHA256);
 const d=await mkdtemp(join(tmpdir(),'nova-packaged-renderer-'));
 try{
  const p=join(d,'index.html');
  await writeFile(p,result.data+'<!-- altered -->');
  await assert.rejects(verifyPackagedRenderer(p),/Packaged renderer checksum mismatch/);
 }finally{await rm(d,{recursive:true,force:true});}
});
test('hashes are distinct and valid',()=>{
 assert.match(APPROVED_RENDERER_SHA256,/^[0-9a-f]{64}$/);
 assert.match(APPROVED_PACKAGED_RENDERER_SHA256,/^[0-9a-f]{64}$/);
 assert.match(REJECTED_RENDERER_SHA256,/^[0-9a-f]{64}$/);
 assert.notEqual(APPROVED_RENDERER_SHA256,REJECTED_RENDERER_SHA256);
 assert.notEqual(APPROVED_PACKAGED_RENDERER_SHA256,REJECTED_RENDERER_SHA256);
 assert.equal(sha256(Buffer.from('abc')),'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
});
test('private/generated paths excluded',()=>{
 for(const name of ['.env','/.git/config','powers/node_modules/a','projects/client/index.html','logs/a','config-credentials.json','foo.sqlite','foo.mjs.bak-before-change','secrets/api.json'])assert.equal(safeRelativePath(name),false,name);
 for(const name of ['src/main.mjs','powers/nova-powers.mjs','skills/coding.md','assets/NOVA.icns'])assert.equal(safeRelativePath(name),true,name);
});
test('canonical CLI engine registry is present and complete',async()=>{
 const result=await verifyCliEngineRegistry({cliRoot:'Nova-Powers-CLI',runtimeRoot:'Nova-Powers-CLI'});
 assert.deepEqual(result.engines,['learning','building','debugging','coding','cloning','reverse']);
 assert.match(result.digest,/^[a-f0-9]{64}$/);
});
test('desktop dispatches through the canonical CLI entrypoint and rejects adapter dispatch',async()=>{
 const cli=await mkdtemp(join(tmpdir(),'nova-cli-baseline-'));
 const desktop=await mkdtemp(join(tmpdir(),'nova-desktop-baseline-'));
 try{
  const cliSource=await readFile('Nova-Powers-CLI/nova-powers.mjs','utf8');
  await writeFile(join(cli,'nova-powers.mjs'),cliSource);
  await (await import('node:fs/promises')).mkdir(join(desktop,'src'),{recursive:true});
  const runtime=await readFile('src/embedded-powers-runtime.mjs','utf8');
  await writeFile(join(desktop,'src','embedded-powers-runtime.mjs'),runtime);
  await verifyCanonicalCliBinding({cliRoot:cli,runtimeRoot:join(desktop,'powers')});
  await writeFile(join(desktop,'src','embedded-powers-runtime.mjs'),runtime.replace('cli.runSisterRequest(routedText','desktop.runSisterRequest(routedText'));
  await assert.rejects(verifyCanonicalCliBinding({cliRoot:cli,runtimeRoot:join(desktop,'powers')}),/not dispatching chat through the canonical Powers CLI/);
 }finally{await rm(cli,{recursive:true,force:true});await rm(desktop,{recursive:true,force:true});}
});
test('desktop injects the canonical CLI engine plan and verified-learning guidance',async()=>{
 const source=await readFile('powers/nova-powers.mjs','utf8');
 assert.match(source,/import\s*\{[^}]*engineRegistryPrompt[^}]*ENGINE_REGISTRY[^}]*\}\s*from ['"]\.\.\/Nova-Powers-CLI\/nova-engine-registry\.mjs['"]/s);
 assert.match(source,/engineRegistryPrompt\(input\).*Registry size confirmed: \$\{ENGINE_REGISTRY\.length\}/s);
 assert.match(source,/record verified reusable learning when useful/);
 assert.match(source,/call load_skill with name adb-access-diagnostics before acting/);
 assert.match(source,/Every real job includes a learning phase/);
 assert.match(source,/Every new owner message is the active objective/);
 assert.match(source,/function isFastReadOnlyQuestion\(input = ''\)/);
 assert.match(source,/if \(!fastReadOnly && workerDepth === 0 && allowTools && jobCanHandle\(input\)\)/);
 assert.match(source,/runAutomaticWorkaround\(\{/);
 assert.match(source,/automaticRecoveryTriggered = true/);
});
test('desktop fast lane keeps simple questions light and sends actions through task preflight',async()=>{
 const source=await readFile('powers/nova-powers.mjs','utf8');
 const start=source.indexOf('function isFastReadOnlyQuestion(input = \'\')');
 const end=source.indexOf('\n}',start);
 assert.ok(start>=0&&end>start,'fast-read-only classifier exists');
 const isFastReadOnlyQuestion=new Function(`${source.slice(start,end+2)}; return isFastReadOnlyQuestion;`)();
 assert.equal(isFastReadOnlyQuestion("What's the weather like?"),true);
 assert.equal(isFastReadOnlyQuestion('What time is it?'),true);
 assert.equal(isFastReadOnlyQuestion('Open the browser and search for the repo'),false);
 assert.equal(isFastReadOnlyQuestion('Fix the ADB connection'),false);
});
test('Fish key settings keep credentials in the main process and ignore local env files',async()=>{
 const main=await readFile('src/voice.mjs','utf8');
 const preload=await readFile('src/preload.cjs','utf8');
 const settings=await readFile('tools/build-approved-with-narration.mjs','utf8');
 const renderer=await readFile('build/web/index.html','utf8');
 const ignore=await readFile('../.gitignore','utf8');
 assert.match(settings,/Set Fish Audio key/);
 assert.match(settings,/native\.voice\('fish-configure'\)/);
 assert.match(settings,/Change Fish voice ID/);
 assert.match(settings,/native\.voice\('fish-set-voice'\)/);
 assert.match(main,/with hidden answer/);
 assert.match(main,/k==='fish-set-voice'/);
 assert.match(main,/serviceSpeed=freeModel\?1:speed/);
 assert.match(main,/AbortSignal\.timeout\(1000\)/);
 assert.match(main,/Fish Audio timed out and Nova local voice is unavailable/);
 assert.match(main,/FISH_AUDIO_API_KEY/);
 assert.match(preload,/voice:\(k,arg\)=>ipcRenderer\.invoke\('powers:voice',k,arg\)/);
 assert.doesNotMatch(renderer,/FISH_AUDIO_API_KEY|FISH_AUDIO_VOICE_ID|6aa4629e2506d4a857/);
 assert.match(ignore,/^\*\*\/\.env\.local$/m);
});
test('Nova desktop conversation voice is natural and complete, not clipped by a briefness rule',async()=>{
 const source=await readFile('powers/nova-powers.mjs','utf8');
 assert.match(source,/You are Nova, Airon's sharp, warm, witty personal assistant/);
 assert.match(source,/light urban slang/);
 assert.match(source,/usually speak in two to four natural sentences/);
 assert.doesNotMatch(source,/Talk naturally and briefly/);
});
test('chat paste reads the system clipboard only on the paste shortcut and inserts at the caret',async()=>{
 const main=await readFile('src/main.mjs','utf8');
 const preload=await readFile('src/preload.cjs','utf8');
 const builder=await readFile('tools/build-approved-with-narration.mjs','utf8');
 assert.match(main,/before-input-event/);
 assert.match(main,/input\.type==='keyDown'&&\(input\.meta\|\|input\.control\)/);
 assert.match(main,/pasteGestureAt=Date\.now\(\)/);
 assert.match(main,/ipcMain\.handle\('powers:paste-text',async\(e\)=>\{\s*if\(e\.sender!==win\?\.webContents\|\|e\.senderFrame!==win\.webContents\.mainFrame\|\|e\.senderFrame\.url!==entryURL\)throw Error\('Invalid frame'\);\s*if\(Date\.now\(\)-pasteGestureAt>1000\)throw Error\('Paste requires a recent keyboard shortcut'\);\s*pasteGestureAt=0;\s*return clipboard\.readText\(\)\.slice\(0,4000\);/);
 assert.match(preload,/pasteText:\(\)=>ipcRenderer\.invoke\('powers:paste-text'\)/);
 assert.match(builder,/event\.metaKey\|\|event\.ctrlKey/);
 assert.match(builder,/input\.setRangeText\(insert,start,end,'end'\)/);
 assert.match(builder,/input\.dispatchEvent\(new Event\('input',\{bubbles:true\}\)\)/);
});
test('chat-final is injected into the renderer conversation event switch',async()=>{
 const builder=await readFile('tools/build-approved-with-narration.mjs','utf8');
 const renderer=await readFile('build/web/index.html','utf8');
 assert.match(builder,/const eventBridgeIndex=html\.indexOf\(eventBridgeMarker\)/);
 assert.match(builder,/const chatEventIndex=html\.indexOf\(chatEventMarker,eventBridgeIndex\)/);
 const bridge=renderer.indexOf('window.powersNativeEvent=(event)=>{');
 const chatFinal=renderer.indexOf("case 'chat-final':",bridge);
 const delta=renderer.indexOf("case 'delta':",bridge);
 const activity=renderer.indexOf('class BodyActivity');
 assert.ok(bridge>=0&&chatFinal>bridge&&chatFinal<delta,'chat-final belongs to the main event switch');
 assert.equal(renderer.indexOf("case 'chat-final':"),chatFinal,'there is only one chat-final handler');
 assert.ok(activity<bridge,'activity tracker remains separate from transcript handling');
});
