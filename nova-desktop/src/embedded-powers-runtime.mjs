import * as zlib from 'node:zlib';

import {promisify} from 'node:util';
const inflateFrame = promisify(zlib.inflate);
async function validBrowserPng(data,signal) {
  // Bound checksum work per event-loop turn, including runs of small chunks.
  const budget=64*1024;
  let remaining=budget, endedData=false;
  if (data.length < 45 || data.length > 33554432 || data.subarray(0,8).toString('hex') !== '89504e470d0a1a0a') return false;
  const chunks = [];
  let expected=0, color, depth, palette=false;
  const passes=[];
  for (let i=8; i+12<=data.length;) {
    const size=data.readUInt32BE(i), end=i+8+size;
    if (end+4>data.length) return false;
    const type=data.toString('latin1',i+4,i+8);
    if (!/^[A-Za-z]{2}[A-Z][A-Za-z]$/.test(type)) return false;
    if (/^[A-Z]/.test(type) && !['IHDR','PLTE','IDAT','IEND'].includes(type)) return false;
    if (chunks.length && type!=='IDAT') endedData=true;
    if (type==='IDAT' && endedData) return false;
    let crc=0;
    for (let start=i+4;start<end;) {
      if (remaining<12) {
        await new Promise(resolve=>setImmediate(resolve));
        if (signal.aborted) return false;
        remaining=budget;
      }
      const part=data.subarray(start,Math.min(start+remaining,end));
      if (zlib.crc32) crc=zlib.crc32(part,crc);
      else {
        crc=~crc;
        for (const byte of part) {
          crc^=byte;
          for(let bit=0;bit<8;bit++) crc=(crc>>>1)^((crc&1)?0xedb88320:0);
        }
        crc=(~crc)>>>0;
      }
      start+=part.length;
      remaining-=part.length;
    }
    if (crc!==data.readUInt32BE(end)) return false;
    const body=data.subarray(i+8,end);
    if (i===8 && type!=='IHDR') return false;
    if (type==='IHDR') {
      if (i!==8 || size!==13 || body[10] || body[11] || body[12]>1) return false;
      const width=body.readUInt32BE(0), height=body.readUInt32BE(4);
      depth=body[8];
      color=body[9];
      const channels=[1,0,3,1,2,0,4][color];
      if (!channels || !width || !height || width*height>67108864) return false;
      if (![1,2,4,8,16].includes(depth) || (depth<8 && color!==0 && color!==3) || (color===3 && depth===16)) return false;
      // Adam7 passes each carry a filter byte per nonempty scanline.
      const layout=body[12] ? [[0,0,8,8],[4,0,8,8],[0,4,4,8],[2,0,4,4],[0,2,2,4],[1,0,2,2],[0,1,1,2]] : [[0,0,1,1]];
      for (const [x,y,dx,dy] of layout) {
        if (width<=x || height<=y) continue;
        const stride=1+Math.ceil(Math.ceil((width-x)/dx)*channels*depth/8);
        expected+=stride*Math.ceil((height-y)/dy);
        if (expected>67108864) return false;
        passes.push({stride,end:expected});
      }
    } else if (type==='PLTE') {
      if (palette || chunks.length || color===0 || color===4 || !size || size%3 || size>768 || (color===3 && size>3*2**depth)) return false;
      palette=true;
    } else if (type==='IDAT') {
      if (color===3 && !palette) return false;
      chunks.push(body);
    }
    else if (type==='IEND') {
      if (size || end+4!==data.length || !chunks.length) return false;
      try {
        const raw=await inflateFrame(Buffer.concat(chunks),{maxOutputLength:expected});
        if (signal.aborted || raw.length!==expected) return false;
        let offset=0;
        for(const pass of passes) for(;offset<pass.end;offset+=pass.stride) if(raw[offset]>4) return false;
        return true;
      } catch { return false; }
    }
    i=end+4;
  }
  return false;
}
import {bindDesktopRuntime} from '../powers/desktop-health.mjs';
import {commandRoute,shapeCommand} from '../Resources/shapes.js';
import {launchGui,openMacUrl} from './nova-gui-app.mjs';
// Powers runtime used by the isolated desktop worker process.
import { randomUUID } from 'node:crypto';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { resolvePowersCliRoot } from './powers-cli-root.mjs';
import { appOpenIntent, launchIntent, realAppPrompt, urlOpenIntent } from '../Resources/launch.js';
import { Receipts, safeText, settingsIntent, stepEvent } from './receipts.mjs';
import { loadSession, saveSession } from './session-store.mjs';

let powersCli = null;
let powersCliRoot = '';
let loadError = '';

const CHAT_PROVIDERS = new Set(['openrouter','nvidia','experiential','omniroute','ollama','glimmer']);
export function conversationProviderOptions(selection) {
  const provider = String(selection?.provider || '').toLowerCase();
  const model = String(selection?.model || '').trim();
  if (!CHAT_PROVIDERS.has(provider) || !model || model.length > 200 || /[\u0000-\u001f]/.test(model)) return { level: 'low' };
  const localOnly = provider === 'ollama' || provider === 'glimmer';
  return { localOnly, model, level: 'low' };
}

async function loadPowers() {
  if (powersCli) return powersCli;
  try {
    powersCliRoot = resolvePowersCliRoot();
    const mod = await import(pathToFileURL(join(powersCliRoot, 'nova-powers.mjs')).href);
    if (typeof mod.runSisterRequest !== 'function' || typeof mod.handleInput !== 'function') throw Error('Powers CLI did not export its request and provider entrypoints.');
    powersCli = mod;
    bindDesktopRuntime(()=>typeof powersCli?.runSisterRequest==='function');
    loadError = '';
    return powersCli;
  } catch (error) {
    loadError = String(error && error.message ? error.message : error);
    throw error;
  }
}

async function selectCliProvider(cli, selection) {
  if (!selection) return {};
  const provider = String(selection.provider || '').toLowerCase();
  const model = String(selection.model || '').trim();
  if (!CHAT_PROVIDERS.has(provider) || !model || model.length > 200 || /[\u0000-\u001f]/.test(model)) throw Error('The selected provider or model is invalid.');
  if (provider === 'experiential') throw Error('The bundled Powers CLI does not expose Experiential as a runtime-selectable provider. Choose an OpenRouter, NVIDIA, OmniRoute, Ollama or Glimmer model, or update the CLI provider interface first.');
  const original = { log: console.log, info: console.info, warn: console.warn };
  try {
    console.log = console.info = console.warn = () => {};
    if (provider === 'glimmer') await cli.handleInput('provider glimmer', null, {});
    else if (provider === 'ollama') await cli.handleInput(`provider local ${model}`, null, {});
    else {
      await cli.handleInput(`provider ${provider}`, null, {});
      await cli.handleInput(`provider model ${model}`, null, {});
    }
  } finally {
    console.log = original.log; console.info = original.info; console.warn = original.warn;
  }
  return { localOnly: provider === 'ollama' || provider === 'glimmer', model };
}

async function withDesktopProviderCredential(selection, fn) {
  const provider = String(selection?.provider || '').toLowerCase();
  let key = '';
  if (['openrouter','nvidia','experiential','omniroute'].includes(provider)) {
    const { SisterMind } = await import(pathToFileURL(join(resolvePowersCliRoot(), 'nova-mind.mjs')).href);
    const name = { openrouter: 'openrouter_api_key', nvidia: 'nvidia_api_key', experiential: 'experiential_api_key', omniroute: 'omniroute_api_key' }[provider];
    try {
      const hit = SisterMind.vaultRecall(name);
      if (hit?.ok !== false) key = String(hit?.value || '').trim();
    } catch { key = ''; }
  }
  const envName = { openrouter: 'OPENROUTER_API_KEY', nvidia: 'NVIDIA_API_KEY', experiential: 'EXPERIENTIAL_API_KEY', omniroute: 'OMNIROUTE_API_KEY' }[provider] || '';
  const scope = createCredentialScope(process.env, key && envName ? { [envName]: key } : {});
  scope.restore();
  try { return await fn(scope); }
  finally { scope.finish(); }
}

export function createCredentialScope(env = process.env, injected = {}) {
  const original = new Map();
  const sensitiveEnvName = name => /(?:^|_)(?:API_KEY|SECRET|PASSWORD|PRIVATE_KEY|ACCESS_KEY|AUTH_TOKEN|TOKEN|CREDENTIALS?)(?:_|$)/i.test(name) && !/(?:_FILE|_PATH)$/i.test(name);
  for (const name of Object.keys(env)) if (sensitiveEnvName(name)) original.set(name, env[name]);
  const hide = () => { for (const name of Object.keys(env)) if (sensitiveEnvName(name)) delete env[name]; };
  const restore = () => {
    for (const [name, value] of original) env[name] = value;
    for (const [name, value] of Object.entries(injected)) env[name] = value;
  };
  const finish = () => { hide(); for (const [name, value] of original) env[name] = value; };
  return { hide, restore, finish };
}

export class EmbeddedPowers {
  constructor({ emit = () => {}, opening = () => {} } = {}) {
    this.emit = emit;
    this.opening = opening;
    this.active = null;
    this.sid = null;
    const saved = loadSession();
    this.messages = Array.isArray(saved.messages) ? saved.messages : null;
    this.selection = saved.selection || null;
    this.a2aInbox = [];
    this.chatQueue = [];
  }

  persist() {
    saveSession({ messages: this.messages, selection: this.selection || null });
  }

  checkpointConversation() {
    this.persist();
    if (Array.isArray(this.messages)) this.emit({ type: 'conversation-state', messages: this.messages });
  }

  receiveA2A(message) {
    if (!message || typeof message !== 'object') return false;
    this.a2aInbox.push(message);
    if (this.a2aInbox.length > 32) this.a2aInbox.splice(0, this.a2aInbox.length - 32);
    this.emit({ type: 'a2a-received', message });
    return true;
  }

  async check() {
    try {
      await loadPowers();
      this.emit({ type: 'connection', connected: true, embedded: true });
      return { ok: true, busy: !!this.active, queued: 0, running: this.active ? 1 : 0, embedded: true, source: 'powers-cli', cliRoot: powersCliRoot };
    } catch {
      this.emit({ type: 'connection', connected: false, embedded: true, message: loadError });
      return null;
    }
  }

  async send(raw) {
    const text = String(raw ?? '').trim();
    if (!text || text.length > 4000) {
      this.emit({ type: 'failure', message: 'Enter a message of up to 4,000 characters.' });
      this.emit({ type: 'idle' });
      return;
    }
    if (this.active) return;
    const ac = new AbortController();
    this.active = ac;
    const route = commandRoute(text);
    this.emit({ type: 'state', message: 'Powers is working…' });
    const receipts = new Receipts();
    let completed = false;
    try {
   if(route==='hold'||route?.shape||shapeCommand(text))throw Error('Visual or ambiguous commands cannot be dispatched as tasks.');
   const page=urlOpenIntent(text);
   if(page&&process.platform==='darwin'){
    this.emit({type:'work-start',tool:'computer',detail:page.url});
    const {SisterBrowser}=await import(pathToFileURL(join(resolvePowersCliRoot(),'nova-browser.mjs')).href);
    process.env.NOVA_BROWSER_HEADLESS='true';
    const result=await SisterBrowser.open(page.url);
    if(result?.ok===true){this.opening({kind:'browser'},ac.signal);completed=true;this.emit({type:'final',text:'Opened '+result.url+' in Nova’s isolated browser.'});}
    this.emit({type:'work-result',tool:'computer',ok:result?.ok===true});
    if(result?.ok!==true)throw Error(result?.error||'The computer tool did not confirm opening the browser page.');
    return;
   }
   const target=appOpenIntent(text);
   if(target&&!page){
    const name=target.name==='web browser'?'browser':target.name;
    this.emit({type:'work-start',tool:'launch_app',detail:name});
    const result=await launchGui({tool:'launch_app',app:name},ac.signal);
    this.emit({type:'work-result',tool:'launch_app',ok:result.ok});
    if(!result.ok||!result.openingTarget)throw Error(result.error||'No application receipt.');
    await this.opening(result.openingTarget,ac.signal);
    return;
   }
      const cli = await loadPowers();
      this.emit({ type: 'connection', connected: true, embedded: true });
      if (!this.sid) this.sid = randomUUID();
   const intent=launchIntent(text);const prompt=intent?realAppPrompt(intent,text):settingsIntent(text)?realAppPrompt({kind:'settings'},text):text;
   const action=route==='build'||/^(?:please\s+)?(?:build|create|implement|fix|repair)\s+(?!sure\b|sense\b|me (?:laugh|smile)\b)/i.test(text);
   const requestText=action?'User request: '+text+'\nUse your permitted Powers tools to produce the requested artifact in the appropriate technology. Use HTML for a requested web page, not as a substitute for a native app. Work only inside the assigned project workspace, never inside the Fluid application bundle. Stream real command output. Verify the result and report its location. Respect all permissions and safety checks. Ask for essential missing details. Report only verified results or a specific blocker.':prompt;

      const pin=this.selection;
      const inbox = this.a2aInbox.splice(0, this.a2aInbox.length);
      const guiOpen = process.platform === 'darwin' && !page && /^\s*(?:(?:please\s+)?(?:open(?:\s+up)?|launch|pull\s+up|show\s+me))\s+/i.test(text);
      const macGuiGuidance = guiOpen
        ? 'For this macOS GUI open request, use the computer tool with action launch-app and the requested app name or .app path. This specific instruction overrides general advice to use launch_terminal_app for apps. Do not use launch_terminal_app; that opens Terminal and is for terminal programs only.'
        : '';
      const dispatchGuidance = macGuiGuidance;
      const routedText = `${inbox.length ? `${requestText}\n\nVerified A2A worker context:\n${JSON.stringify(inbox).slice(0, 12000)}` : requestText}${dispatchGuidance ? `\n\n${dispatchGuidance}` : ''}`;
      const runMessages = this.messages ? [...this.messages] : undefined;
      if (dispatchGuidance && runMessages?.[0]?.role === 'system') {
        runMessages[0] = { ...runMessages[0], content: `${runMessages[0].content || ''}\n\n${dispatchGuidance}` };
      }
      const answer = await withDesktopProviderCredential(pin, async credential => {
        const provider = await selectCliProvider(cli, pin);
        return cli.runSisterRequest(routedText, {
        ...provider,
        messages: runMessages,
        context: dispatchGuidance,
        signal: ac.signal,
        onConversation: conversation => {
          this.messages = conversation;
          this.persist();
          this.emit({ type: 'conversation-state', messages: conversation });
        },
        onToken: token => {
          if (typeof token === 'string' && token) this.emit({ type: 'delta', text: token.slice(0, 100000) });
        },
        onStep: async step => {
          this.checkpointConversation();
          const ev = stepEvent(step && typeof step === 'object' ? step : { text: String(step || '') });
          if (ev) this.emit(ev);
          if (step?.type === 'action' && ev) receipts.action(step.tool, step.input);
          if (step?.type === 'result' && ev) {
            const target = receipts.result(step.tool, step);
            if (target) this.opening(target, ac.signal);
          }
        },
        onAction: async () => credential.hide(),
        onToolResult: async () => credential.restore(),
        });
      });
      if (ac.signal.aborted) throw Error('Stop requested.');
      completed = true;
      this.emit({ type: 'final', text: String(answer ?? '').slice(0, 100000) });
    } catch (error) {
      if (this.active === ac) {
        this.sid = null;
        this.emit({
          type: 'failure',
          message: ac.signal.aborted ? 'Stop requested. Already dispatched actions may finish.' : safeText(error && error.message ? error.message : error, 300)
        });
      }
    } finally {
      receipts.clear();
      if (this.active === ac) {
        this.active = null;
        this.emit({ type: 'idle' });
      }
      if (!completed && !ac.signal.aborted) this.messages = this.messages;
      const queuedChat = this.chatQueue.shift();
      if (queuedChat) queueMicrotask(() => void this.chat(queuedChat.text, queuedChat.selection));
    }
  }

  async chat(raw, selectedProvider = this.selection) {
    const text = String(raw ?? '').trim();
    if (!text || text.length > 4000) return;
    if (this.active) {
      if (this.chatQueue.length >= 32) this.emit({ type: 'chat-failure', message: 'The chat queue is full. Wait for Powers to finish before sending more.' });
      else this.chatQueue.push({ text, selection: selectedProvider ? { ...selectedProvider } : null });
      return;
    }
    const controller = new AbortController();
    this.active = controller;
    try {
      const provider = conversationProviderOptions(selectedProvider);
      const cli = await loadPowers();
      const priorMessages = Array.isArray(this.messages)
        ? this.messages.filter(message => !(
          message?.role === 'system' &&
          /^(?:TASK CONTINUATION|NEW TASK BOUNDARY):/.test(String(message.content || ''))
        ))
        : undefined;
      const answer = await withDesktopProviderCredential(selectedProvider, async credential => {
        const selected = await selectCliProvider(cli, selectedProvider);
        return cli.runSisterRequest(text, {
        ...provider,
        ...selected,
        messages: priorMessages ? [...priorMessages] : undefined,
        signal: controller.signal,
        allowTools: true,
        onConversation: conversation => { this.messages = conversation; this.persist(); },
        onToken: token => {
          if (typeof token === 'string' && token) this.emit({ type: 'delta', text: token.slice(0, 100000) });
        },
        onStep: async step => {
          this.checkpointConversation();
          const event = stepEvent(step && typeof step === 'object' ? step : { text: String(step || '') });
          if (event) this.emit(event);
        },
        onAction: async () => credential.hide(),
        onToolResult: async () => credential.restore(),
        });
      });
      if (controller.signal.aborted) throw Error('Stop requested.');
      this.emit({ type: 'chat-final', text: String(answer ?? '').slice(0, 100000) });
    } catch (error) {
      if (!controller.signal.aborted) this.emit({ type: 'chat-failure', message: safeText(error?.message || error, 300) });
    } finally {
      this.persist();
      if (this.active === controller) this.active = null;
      const next = this.chatQueue.shift();
      if (next) queueMicrotask(() => void this.chat(next.text, next.selection));
    }
  }

  cancel() {
    this.chatQueue.length = 0;
    this.active?.abort();
    this.sid = null;
    void import(pathToFileURL(join(resolvePowersCliRoot(), 'nova-browser.mjs')).href).then(({ SisterBrowser }) => SisterBrowser.cancelPendingRun()).catch(() => {});
  }

  async catalog(choice){
    if(choice===undefined){
      const mod=await import('../powers/nova-powers.mjs');
      if(!this.pending)this.pending=mod.desktopCatalog().finally(()=>this.pending=null);
      this.options=await this.pending;
      return {...this.options,active:this.selection||null}
    }
    const {provider,model}=choice||{},o=this.options;
    if(this.active||!o||!Object.hasOwn(o.groups,provider)||o.missing.includes(provider)||!o.groups[provider].includes(model))throw Error('Unavailable');
    this.selection=Object.freeze({provider,model});
    return this.selection
  }
  async settingsSnapshot(){
    const mod=await import('../powers/nova-powers.mjs');
    return mod.desktopSettingsSnapshot();
  }
  async saveProviderKey(provider,key){
    const mod=await import('../powers/nova-powers.mjs');
    return mod.desktopSaveProviderKey(provider,key);
  }
  async setApprovalRequired(required){
    if(typeof required!=='boolean')throw Error('Approval setting must be true or false.');
    const mod=await import('../powers/nova-powers.mjs');
    return mod.desktopSetApprovalRequired(required);
  }
  async browserFrame(signal){
    if(signal.aborted)return null;
    const {SisterBrowser}=await import(pathToFileURL(join(resolvePowersCliRoot(), 'nova-browser.mjs')).href);
   if(signal.aborted)return null;
   const status=await SisterBrowser.status();
   if(signal.aborted||!status?.open)return null;
   const shot=await SisterBrowser.captureFrame();
   if(signal.aborted||!shot?.ok||!Buffer.isBuffer(shot.data))return null;
   if(!await validBrowserPng(shot.data,signal)||signal.aborted)return null;
   return {type:'browser-frame',data:'data:image/png;base64,'+shot.data.toString('base64'),pointer:SisterBrowser.pointer()}
  }
  async browserControl(action,payload={}){
   const {SisterBrowser}=await import(pathToFileURL(join(resolvePowersCliRoot(), 'nova-browser.mjs')).href);
   if(action==='takeover')return SisterBrowser.takeOver(true,{bringToFront:false});
   if(action==='return')return SisterBrowser.takeOver(false,{bringToFront:false});
   if(action==='input')return SisterBrowser.humanAction(payload);
   return {ok:false,error:'Unsupported browser control action.'}
  }
}
