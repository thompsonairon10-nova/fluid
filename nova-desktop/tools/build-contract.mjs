import { readFile, stat, lstat, cp, mkdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { basename, dirname, join, relative, resolve } from 'node:path';

export const APPROVED_RENDERER_SHA256 = '212dec42d54769b3f5760e7996f2832fcd70841931107893371a165eda2f9d81';
export const REJECTED_RENDERER_SHA256 = 'aa6d45a3502e6cef92225f940eeefb6d7ec96a9f8905d6d74e099759ed233e6a';
export const TOOLCHAIN = Object.freeze({ electron: '45.8.2', '@electron/packager': '20.3.1', esbuild: '0.28.2' });
export const NOVA_JPEG_SHA256 = '5fabdf37c058a3e69480aacae058ec620a17d9e0cef62759c75d237b1322a469';
export const APP_NAME = 'Powers Liquid Classic Rain';
export const BUNDLE_ID = 'ai.nova.powers.liquid.electron';
export const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
export async function verifyCanonicalCliBinding({ cliRoot, runtimeRoot }) {
  const cliPath = join(resolve(cliRoot), 'nova-powers.mjs');
  const runtimePath = join(dirname(resolve(runtimeRoot)), 'src', 'embedded-powers-runtime.mjs');
  const [cli, runtime] = await Promise.all([readFile(cliPath, 'utf8'), readFile(runtimePath, 'utf8')]);
  if (!/export async function runSisterRequest\(input, opts = \{\}\)/.test(cli) || !/export async function handleInput\(input, rl = null, opts = \{\}\)/.test(cli)) {
    throw Error('The selected canonical Powers CLI is missing its request or provider-selection entrypoint.');
  }
  if (!runtime.includes('resolvePowersCliRoot()') || !runtime.includes("import(pathToFileURL(join(powersCliRoot, 'nova-powers.mjs')).href)") || !runtime.includes('cli.runSisterRequest(routedText')) {
    throw Error('Nova Desktop is not dispatching chat through the canonical Powers CLI entrypoint.');
  }
  if (!runtime.includes('cli.handleInput(`provider ${provider}`') || !runtime.includes('SisterMind.vaultRecall(name)') || !runtime.includes('onAction: async () => credential.hide()')) {
    throw Error('Nova Desktop provider selection or protected credential bridge is missing.');
  }
  if (!runtime.includes('async function createCredentialScope') && !runtime.includes('export function createCredentialScope')) {
    throw Error('Nova Desktop is missing its child-process credential isolation scope.');
  }
  return { cli: sha256(cli), runtime: sha256(runtime) };
}

export async function requireFile(path) {
  let info;
  try { info = await stat(path); } catch { throw new Error('Required file missing: '+path); }
  if (!info.isFile()) throw new Error('Not a file: '+path);
  return path;
}
export async function verifyRenderer(path) {
  await requireFile(path);
  const data = await readFile(path);
  const digest = sha256(data);
  if (digest !== APPROVED_RENDERER_SHA256) throw new Error(
    'Renderer checksum mismatch: '+digest+'\n'+
    (digest===REJECTED_RENDERER_SHA256 ? 'This is the rejected Desktop renderer. ' : '')+
    'Use the original approved renderer, not another animation or shell.');
  return { path, digest, data };
}
export async function verifyPackagedRenderer(path) {
  await requireFile(path);
  const data = await readFile(path, 'utf8');
  const digest = sha256(data);
  if (digest !== APPROVED_RENDERER_SHA256 && !data.includes('NOVA_LIVE_NARRATION_ENGINE_V1')) {
    throw new Error('Packaged renderer is neither the approved renderer nor the approved renderer with the live narration engine.');
  }
  return { path, digest, data };
}
export async function verifyCliEngineRegistry({ cliRoot, runtimeRoot }) {
  const required = ['learning', 'building', 'debugging', 'coding', 'cloning', 'reverse'];
  const sourcePath = join(resolve(cliRoot), 'nova-engines.mjs');
  const runtimePath = join(resolve(runtimeRoot), 'nova-engines.mjs');
  await requireFile(sourcePath);
  await requireFile(runtimePath);
  const [source, runtime] = await Promise.all([readFile(sourcePath, 'utf8'), readFile(runtimePath, 'utf8')]);
  if (sha256(source) !== sha256(runtime)) throw Error('CLI engine registry mismatch: staged nova-engines.mjs is not the canonical Nova-Powers-CLI file.');
  if (!/export\s+const\s+SisterEngines\s*=/.test(runtime)) throw Error('CLI engine registry missing SisterEngines export.');
  const missing = required.filter(name => !new RegExp(`\\b${name}\\b`).test(runtime));
  if (missing.length) throw Error(`CLI engine registry missing engines: ${missing.join(', ')}`);
  return { path: runtimePath, digest: sha256(runtime), engines: required };
}
export async function selectRenderer(root) {
  const narrated = join(root,'build/web/index.html');
  try { const candidate = await verifyPackagedRenderer(narrated); if (candidate.data.includes('NOVA_LIVE_NARRATION_ENGINE_V1')) return candidate; } catch {}
  const candidate = join(root,'build/approved/index.html');
  try { await stat(candidate); } catch (e) {
    if (e.code!=='ENOENT') throw e;
    return verifyRenderer(join(root,'build/web/index.html'));
  }
  return verifyRenderer(candidate);
}
const excludedDirs = new Set(['.git','.github','.githooks','node_modules','dist','logs','log','graphify-out','cache','caches','__pycache__','.cache','projects','backups','backup','rollback','tmp']);
function safePart(part) {
  const lower=part.toLowerCase();
  if (excludedDirs.has(lower)||lower.startsWith('.env')||lower.startsWith('.npmrc')||lower.startsWith('.gitconfig')||lower.startsWith('.ssh'))return false;
  if (/(?:^|[._-])(?:credentials?|secrets?|tokens?|private[-_]?keys?|pairing[-_]?state)(?:[._-]|$)/i.test(part))return false;
  if (/\.(?:log|sqlite3?|db|pem|p12|pfx|key|bak|swp|zip|dmg)$/i.test(part))return false;
  if (/\.bak(?:[-.]|$)/i.test(part)||lower==='session-history.md')return false;
  return true;
}
export function safeRelativePath(path) { return path.split(/[\\/]/).filter(Boolean).every(safePart); }
export async function copySourceTree(src,dest) {
  const root=resolve(src);
  await mkdir(dest,{recursive:true});
  await cp(root,dest,{recursive:true,force:true,filter:async path=>{
    const rel=relative(root,path);
    if (rel && !safeRelativePath(rel))return false;
    // Do not follow links out of the checkout or package a developer's local build.
    return !(await lstat(path)).isSymbolicLink();
  }});
}
export function verifyPinnedManifest(manifest,lock) {
  for(const [name,version] of Object.entries(TOOLCHAIN)){
    if(manifest.devDependencies?.[name]!==version)throw Error('Unpinned '+name);
    if(lock.packages?.['']?.devDependencies?.[name]!==version ||
       lock.packages?.['node_modules/'+name]?.version!==version)throw Error('Lockfile mismatch: '+name);
  }
}
