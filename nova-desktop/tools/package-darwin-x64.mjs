import { prepareRenderer } from './fluid-rust.mjs';
import { readFile, writeFile, mkdir, mkdtemp, rm, copyFile, stat, realpath } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { join, resolve } from 'node:path';
import { tmpdir, homedir } from 'node:os';
import { packager } from '@electron/packager';
import { build } from 'esbuild';
import { APP_NAME, BUNDLE_ID, NOVA_JPEG_SHA256, sha256, TOOLCHAIN, copySourceTree, selectRenderer, requireFile, verifyPinnedManifest, verifyPackagedRenderer, verifyCliEngineRegistry, verifyCanonicalCliBinding } from './build-contract.mjs';

function run(command,args,options={}){
 const result=spawnSync(command,args,{stdio:'inherit',...options});
 if(result.error||result.status!==0)throw Error(command+' failed: '+(result.error?.message??result.status));
}
function capture(command,args) {
 const result=spawnSync(command,args,{encoding:'utf8'});
 if(result.error||result.status!==0)throw Error(command+' failed: '+(result.error?.message??result.stderr));
 return result.stdout.trim();
}
function installRuntime(cwd) {
 const npm=spawnSync('npm',['--version'],{stdio:'ignore'});
 if(!npm.error&&npm.status===0){
  run('npm',['ci','--omit=dev','--ignore-scripts','--no-audit','--no-fund'],{cwd,env:{...process.env,PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD:'1'}});
  return 'npm ci';
 }
 const pnpm=spawnSync('pnpm',['--version'],{stdio:'ignore'});
 if(!pnpm.error&&pnpm.status===0){
  run('pnpm',['install','--prod','--ignore-scripts','--no-frozen-lockfile'],{cwd,env:{...process.env,PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD:'1'}});
  return 'pnpm install --prod';
 }
 throw Error('No supported package installer found: npm or pnpm is required.');
}
const root=resolve('.');
const canonicalCliRoot=resolve(process.env.NOVA_POWERS_ROOT||join(homedir(),'Nova-Powers-CLI'));
let stage;
try {
 if(process.platform!=='darwin'||process.arch!=='x64')throw Error('Run on the Intel Mac (darwin x64), with macOS 13+ and Apple Command Line Tools.');
 const [maj,min]=process.versions.node.split('.').map(Number);
 if(maj<22||(maj===22&&min<12))throw Error('Node >=22.12.0 is required.');
 if(Number(capture('sw_vers',['-productVersion']).split('.')[0])<13)throw Error('macOS 13+ required by Electron 45.');
 capture('xcrun',['--find','swiftc']);
 const manifest=JSON.parse(await readFile(join(root,'package.json'),'utf8'));
 const lock=JSON.parse(await readFile(join(root,'package-lock.json'),'utf8'));
 verifyPinnedManifest(manifest,lock);
 const base=await selectRenderer(root);
 await verifyPackagedRenderer(base.path);
 const renderer=prepareRenderer(base);
 async function checkStaged(path) {
   if (sha256(await readFile(path)) !== renderer.digest) throw Error('Staged renderer mismatch');
 }
 run(process.execPath,['tools/verify-package-inputs.mjs'],{cwd:root});
 stage=await mkdtemp(join(tmpdir(),'nova-fluid-package-'));
 for(const dir of ['src','Resources','assets','Nova-Powers-CLI'])await copySourceTree(join(root,dir),join(stage,dir));

 // The app imports ./powers. Seed it from the explicitly vendored source,
 // then overlay the desktop-specific adapter files committed to Fluid.
 // Neither an external ~/NovaCLI tree nor a pre-existing .app shell is used.
 await copySourceTree(join(stage,'Nova-Powers-CLI'),join(stage,'powers'));
 await copySourceTree(join(root,'powers'),join(stage,'powers'));
 await verifyCliEngineRegistry({cliRoot:canonicalCliRoot,runtimeRoot:canonicalCliRoot});
 await verifyCanonicalCliBinding({cliRoot:canonicalCliRoot,runtimeRoot:join(stage,'powers')});
 const runtimeManifest=JSON.parse(await readFile(join(stage,'Nova-Powers-CLI/package.json'),'utf8'));
 const runtimeLock=JSON.parse(await readFile(join(stage,'Nova-Powers-CLI/package-lock.json'),'utf8'));
 const actual=runtimeManifest.dependencies??{}, locked=runtimeLock.packages?.['']?.dependencies??{};
 if(JSON.stringify(Object.entries(actual).sort())!==JSON.stringify(Object.entries(locked).sort()))throw Error('Runtime dependency lock mismatch: reconcile powers with the vendored lock before packaging.');
 await requireFile(join(stage,'powers/desktop-health.mjs'));
 await requireFile(join(stage,'powers/nova-powers.mjs'));
 await requireFile(join(stage,'powers/nova-instant-local.mjs'));
 // Verify all statically reachable imports before making an app.
 await build({entryPoints:[join(stage,'src/main.mjs')],platform:'node',format:'esm',bundle:true,write:false,packages:'external',external:['electron'],logLevel:'warning'});
 installRuntime(join(stage,'Nova-Powers-CLI'));
 await mkdir(join(stage,'build/web'),{recursive:true});
 await writeFile(join(stage,'build/web/index.html'),renderer.data);
 await checkStaged(join(stage,'build/web/index.html'));
 await writeFile(join(stage,'package.json'),JSON.stringify({name:manifest.name,version:manifest.version,private:true,type:'module',main:'src/main.mjs',description:'NOVA Powers standalone desktop'},null,2)+'\n');
 run('xcrun',['swiftc','-O','-framework','Cocoa','-framework','CoreGraphics',join(stage,'src/native-probe.swift'),'-o',join(stage,'build/native-window-probe')],{env:{...process.env,MACOSX_DEPLOYMENT_TARGET:'13.0'}});
 // The ZIP contains ICNS. GitHub may store the exact supplied JPEG in
 // base64 text instead, so create the native icon at build time on macOS.
 const icon=join(stage,'assets/NOVA.icns');
 try { await requireFile(icon); } catch {
  const data=Buffer.from((await readFile(join(stage,'assets/NOVA-original.jpeg.b64'),'utf8')).trim(),'base64');
  if(sha256(data)!==NOVA_JPEG_SHA256)throw Error('NOVA icon artwork checksum mismatch.');
  const jpeg=join(stage,'assets/NOVA-recovered.jpeg');
  await writeFile(jpeg,data);
  const iconset=join(stage,'assets/NOVA.iconset');await mkdir(iconset,{recursive:true});
  for(const dim of [16,32,128,256,512])for(const scale of [1,2]){
   const d=dim*scale;
   run('sips',['-s','format','png','-z',String(d),String(d),jpeg,'--out',join(iconset,'icon_'+dim+'x'+dim+(scale===2?'@2x':'')+'.png')]);
  }
  run('iconutil',['-c','icns',iconset,'-o',icon]);
  await requireFile(icon);
 }
 const out=resolve('dist','build-'+new Date().toISOString().replace(/[:.]/g,'-'));
 const results=await packager({dir:stage,name:APP_NAME,appBundleId:BUNDLE_ID,appVersion:manifest.version,platform:'darwin',arch:'x64',electronVersion:TOOLCHAIN.electron,out,asar:false,overwrite:false,prune:false,icon,extendInfo:{NSMicrophoneUsageDescription:'NOVA uses your microphone when you enable Live voice.'}});
 if(results.length!==1)throw Error('Expected a single native application output.');
 const app=join(results[0],APP_NAME+'.app');
 const resource=join(app,'Contents/Resources/app');
 await checkStaged(join(resource,'build/web/index.html'));
 await requireFile(join(resource,'Nova-Powers-CLI/nova-powers.mjs'));
 await requireFile(join(resource,'powers/nova-powers.mjs'));
 await requireFile(join(resource,'build/native-window-probe'));
 run('codesign',['--force','--deep','--sign','-',app]);
 run('codesign',['--verify','--deep','--strict',app]);
 console.log(JSON.stringify({status:'PACKAGE_BUILT_NATIVE_LAUNCH_NOT_VERIFIED',app:await realpath(app),renderer:renderer.digest,signature:'ad-hoc verified',next:'Open this staged app and verify the visual and live runtime before replacing any installed app.'},null,2));
} catch(e) { console.error(e.message); process.exitCode=1; }
finally { if(stage)await rm(stage,{recursive:true,force:true}); }
