import {bindDesktopRuntime} from '../powers/desktop-health.mjs';
import {commandRoute,shapeCommand} from '../Resources/shapes.js';
import {launchGui,openMacUrl} from './nova-gui-app.mjs';
// Powers runtime used by the isolated desktop worker process.
import { randomUUID } from 'node:crypto';
import { appOpenIntent, launchIntent, realAppPrompt, urlOpenIntent } from '../Resources/launch.js';
import { Receipts, safeText, settingsIntent, stepEvent } from './receipts.mjs';
import { loadSession, saveSession } from './session-store.mjs';

let runSisterRequest = null;
let loadError = '';

const CHAT_PROVIDERS = new Set(['openrouter','nvidia','experiential','omniroute','ollama','glimmer']);
export function conversationProviderOptions(selection) {
  const provider = String(selection?.provider || '').toLowerCase();
  const model = String(selection?.model || '').trim();
  if (!CHAT_PROVIDERS.has(provider) || !model || model.length > 200 || /[\u0000-\u001f]/.test(model)) return { level: 'low' };
  const localOnly = provider === 'ollama' || provider === 'glimmer';
  return { desktopProvider: provider, localOnly, model, level: 'low' };
}

async function loadPowers() {
  if (runSisterRequest) return runSisterRequest;
  try {
    const mod = await import('../powers/nova-powers.mjs');
    if (typeof mod.runSisterRequest !== 'function') throw Error('Powers source did not export the execution runtime.');
    runSisterRequest = mod.runSisterRequest;
    bindDesktopRuntime(()=>typeof runSisterRequest==='function');
    try {
      const tools = await import('../Nova-Powers-CLI/nova-tools.mjs');
      if (tools.SisterTools && !tools.SisterTools.__fluidStreamWrapped) {
        const original = tools.SisterTools.run_command.bind(tools.SisterTools);
        tools.SisterTools.run_command = async (cmd, opts = {}) => {
          const result = await original(cmd, opts);
          return result;
        };
        tools.SisterTools.__fluidStreamWrapped = true;
      }
    } catch { /* streaming is best-effort */ }
    loadError = '';
    return runSisterRequest;
  } catch (error) {
    loadError = String(error && error.message ? error.message : error);
    throw error;
  }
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
      return { ok: true, busy: !!this.active, queued: 0, running: this.active ? 1 : 0, embedded: true, source: 'powers' };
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
    const {SisterBrowser}=await import('../Nova-Powers-CLI/nova-browser.mjs');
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
      const run = await loadPowers();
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
      const answer = await run(routedText, {
        ...(pin?{desktopProvider:pin.provider,localOnly:['ollama','glimmer'].includes(pin.provider),model:pin.model}:{}),
        messages: runMessages,
        context: dispatchGuidance,
        signal: ac.signal,
        onConversation: conversation => { this.messages = conversation; },
        onToken: token => {
          if (typeof token === 'string' && token) this.emit({ type: 'delta', text: token.slice(0, 100000) });
        },
        onStep: async step => {
          const ev = stepEvent(step && typeof step === 'object' ? step : { text: String(step || '') });
          if (ev) this.emit(ev);
          if (step?.type === 'action' && ev) receipts.action(step.tool, step.input);
          if (step?.type === 'result' && ev) {
            const target = receipts.result(step.tool, step);
            if (target) this.opening(target, ac.signal);
          }
        },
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
      const run = await loadPowers();
      const priorMessages = Array.isArray(this.messages)
        ? this.messages.filter(message => !(
          message?.role === 'system' &&
          /^(?:TASK CONTINUATION|NEW TASK BOUNDARY):/.test(String(message.content || ''))
        ))
        : undefined;
      const answer = await run(text, {
        ...provider,
        messages: priorMessages ? [...priorMessages] : undefined,
        signal: controller.signal,
        allowTools: true,
        onConversation: conversation => { this.messages = conversation; },
        onStep: async step => {
          const event = stepEvent(step && typeof step === 'object' ? step : { text: String(step || '') });
          if (event) this.emit(event);
        },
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
    void import('../Nova-Powers-CLI/nova-browser.mjs').then(({ SisterBrowser }) => SisterBrowser.cancelPendingRun()).catch(() => {});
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
   const {SisterBrowser}=await import('../Nova-Powers-CLI/nova-browser.mjs');
   if(signal.aborted||!(await SisterBrowser.status()).open)return null;
   const shot=await SisterBrowser.captureFrame();
   if(!shot.ok||signal.aborted||!Buffer.isBuffer(shot.data)||shot.data.length<8||shot.data.readUInt32BE(0)!==0x89504e47)return null;
   return {type:'browser-frame',data:'data:image/png;base64,'+shot.data.toString('base64'),pointer:SisterBrowser.pointer()}
  }
  async browserControl(action,payload={}){
   const {SisterBrowser}=await import('../Nova-Powers-CLI/nova-browser.mjs');
   if(action==='takeover')return SisterBrowser.takeOver(true,{bringToFront:false});
   if(action==='return')return SisterBrowser.takeOver(false,{bringToFront:false});
   if(action==='input')return SisterBrowser.humanAction(payload);
   return {ok:false,error:'Unsupported browser control action.'}
  }
}
