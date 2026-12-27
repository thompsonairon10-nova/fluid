import {commandRoute} from './shapes.js';
// Powers desktop shell: messages enter the native, loopback-only bridge.
import {createRenderer} from './shader.js';
import {cleanMessage} from './chat.js';
import {chunks,durationFor} from './core.js';
import {conceptForm,poseForText,POSES} from './speech.js';
import {dragOrbit,easeOrbit,FrameQuality} from './orbit.js';
import {Transcript} from './transcript.js';
import {TerminalMirror} from './terminal.js';
import {shapeCommand,retargetShape} from './shapes.js';
import {BodyDock,StartupHome,homeCommand} from './dock.js';
import {overlayCommand} from './overlay.js';
import {launchIntent,LaunchPrelude,isTaskRequest} from './launch.js';
import {BodyActivity,activityStrength,doubleEscape} from './activity.js';
const $=id=>document.getElementById(id);
const meshCanvas=$('liquid-mesh');
const canvas=$('liquid'), fallback=$('fallback'), form=$('message-form'),input=$('message'),projection=$('projection'), feedback=$('feedback'), send=$('send');
const native=window.powersElectron??window.webkit?.messageHandlers?.powers;
const slashMenu=$('slash-menu');let slashItems=[],slashVisible=[],slashIndex=0,slashOpen=false,slashCatalogLoaded=false;
const transcript=new Transcript(), rail=$('transcript'), stage=$('stage'),messagesToggle=$('messages-toggle');
const rows=new Map();let messagesVisible=false,bodyFront=true;
let nativeHandoffState="returned";
const terminal=new TerminalMirror(),terminalWindow=$('terminal'),terminalLines=$('terminal-lines'),terminalState=$('terminal-state');
const workMirror=new TerminalMirror(),workWindow=$('work-window'),workLines=$('work-lines'),workState=$('work-state');
function syncWork(){
 workWindow.hidden=!workMirror.rows.length;stage.classList.toggle('has-work',!!workMirror.rows.length);
 workState.textContent=workMirror.workPending?'WORKING':'IDLE';workState.dataset.running=String(workMirror.workPending>0);
 const atBottom=workLines.scrollHeight-workLines.scrollTop-workLines.clientHeight<40;
 workLines.replaceChildren(...workMirror.rows.map(row=>{const el=document.createElement('pre');el.className=row.kind;el.textContent=row.text;return el;}));if(atBottom)workLines.scrollTop=workLines.scrollHeight;
}
function syncTerminal(){
 const atBottom=terminalLines.scrollHeight-terminalLines.scrollTop-terminalLines.clientHeight<40;
 terminalWindow.hidden=!terminal.rows.length;
 stage.classList.toggle('has-terminal',!!terminal.rows.length);
 terminalState.textContent=terminal.displayState==='running'?'RUNNING':terminal.displayState==='requested'?'WORKING':'IDLE';terminalState.dataset.running=String(terminal.displayState!=='idle');
 terminalLines.replaceChildren(...terminal.rows.map(row=>{const el=document.createElement('pre');el.className=row.kind;el.textContent=row.text;return el;}));
 if(atBottom)terminalLines.scrollTop=terminalLines.scrollHeight;
}
const messageLinkRules=[
 {kind:'url',re:/\bhttps?:\/\/[^\s<]+/gi,href:value=>value.replace(/[),.;!?]+$/,'')},
 {kind:'email',re:/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi,href:value=>`mailto:${value}`},
 {kind:'phone',re:/(?<![\w])(?:\+?1[\s.-]?)?(?:\(\d{3}\)|\d{3})[\s.-]\d{3}[\s.-]\d{4}\b/g,href:value=>`tel:${value.replace(/[^\d+]/g,'')}`},
 {kind:'address',re:/\b\d{1,6}\s+[A-Za-z0-9.'-]+(?:\s+[A-Za-z0-9.'-]+){0,5}\s+(?:Street|St|Avenue|Ave|Road|Rd|Boulevard|Blvd|Drive|Dr|Lane|Ln|Way|Court|Ct|Place|Pl|Parkway|Pkwy|Highway|Hwy|Terrace|Ter|Circle|Cir)\b(?:,\s*[A-Za-z .'-]+(?:,\s*[A-Z]{2})?(?:\s+\d{5}(?:-\d{4})?)?)?/gi,href:value=>`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(value)}`},
 {kind:'business',re:/\b[A-Z][\w&.'-]*(?:\s+[A-Z][\w&.'-]*){0,4}\s+(?:LLC|Inc\.?|Corporation|Corp\.?|Company|Co\.?|Cafe|Café|Restaurant|Hotel|Bank|Pharmacy|Market|Studio|Salon|Auto|Church|School|Hospital|Services|Realty|Real Estate)\b/g,href:value=>`https://www.google.com/search?q=${encodeURIComponent(value)}`}
];
function linkifyMessage(content,text){
 const value=String(text??''),matches=[];
 for(const rule of messageLinkRules)for(const hit of value.matchAll(rule.re))matches.push({start:hit.index,end:hit.index+hit[0].length,text:hit[0],kind:rule.kind,href:rule.href(hit[0])});
 matches.sort((a,b)=>a.start-b.start||b.end-a.end);
 const selected=[];let end=0;
 for(const match of matches)if(match.start>=end){selected.push(match);end=match.end}
 content.replaceChildren();let cursor=0;
 for(const match of selected){if(match.start>cursor)content.append(document.createTextNode(value.slice(cursor,match.start)));const link=document.createElement('a');link.className='message-link';link.href=match.href;link.textContent=match.text;link.dataset.linkKind=match.kind;link.setAttribute('data-message-link','');link.title=match.kind==='address'?'Open in Maps':match.kind==='business'?'Search this business':`Open ${match.kind}`;content.append(link);cursor=match.end}
 if(cursor<value.length)content.append(document.createTextNode(value.slice(cursor)));
}
function renderMessage(content,text){
 const lines=String(text??'').split(/\r?\n/);content.replaceChildren();let i=0;
 while(i<lines.length){
  if(!lines[i].trim()){i++;continue}
  if(/^```/.test(lines[i].trim())){const pre=document.createElement('pre');pre.className='message-code';i++;const code=[];while(i<lines.length&&!/^```/.test(lines[i].trim()))code.push(lines[i++]);if(i<lines.length)i++;pre.textContent=code.join('\n');content.append(pre);continue}
  const bullet=/^\s*[-*•]\s+/.test(lines[i]),numbered=/^\s*\d+[.)]\s+/.test(lines[i]);
  if(bullet||numbered){const list=document.createElement(numbered?'ol':'ul');list.className='message-list';while(i<lines.length&&(numbered?/^\s*\d+[.)]\s+/:/^\s*[-*•]\s+/).test(lines[i])){const item=document.createElement('li');linkifyMessage(item,lines[i].replace(numbered?/^\s*\d+[.)]\s+/:/^\s*[-*•]\s+/,''));list.append(item);i++;}content.append(list);continue}
  const block=document.createElement('div');block.className='message-block';linkifyMessage(block,lines[i]);content.append(block);i++;
 }
}
function syncTranscript(){
 const atBottom=rail.scrollHeight-rail.scrollTop-rail.clientHeight<50;
 const ids=new Set(transcript.items.map(x=>x.id));
 for(const [id,row] of rows)if(!ids.has(id)){row.remove();rows.delete(id);}
 for(const entry of transcript.items){
  let row=rows.get(entry.id);
  if(!row){
   row=document.createElement('article');row.className=entry.role;
   const label=document.createElement('span');label.className='who';label.textContent=entry.role==='user'?'You':entry.role==='powers'?'Powers':'';
   const content=document.createElement('p');row.append(label,content);
   if(entry.role==='user'||entry.role==='powers'){
    const copy=document.createElement('button');copy.type='button';copy.className='copy-message';copy.setAttribute('aria-label','Copy message');copy.title='Copy message';copy.setAttribute('data-copy-message','');row.append(copy);
   }
   rail.append(row);rows.set(entry.id,row);
  }
  const content=row.querySelector('p');if(content.textContent!==entry.text||!content.querySelector('[data-message-link]'))renderMessage(content,entry.text);
 }
 rail.hidden=!messagesVisible||!transcript.items.length;stage.classList.toggle('has-chat',messagesVisible&&!!transcript.items.length);stage.classList.toggle('body-front',bodyFront);
 messagesToggle.setAttribute('aria-expanded',String(messagesVisible));messagesToggle.setAttribute('aria-label',messagesVisible?'Hide messages':'Show messages');messagesToggle.title=messagesVisible?'Hide messages':'Show messages';
 if(atBottom)rail.scrollTop=rail.scrollHeight;
}
messagesToggle.addEventListener('click',()=>{messagesVisible=!messagesVisible;syncTranscript();});
async function copyMessage(button){
 const row=button.closest('article');const content=row?.querySelector('p');if(!content)return;
 const text=content.textContent||'';if(!text)return;
 try{
  if(native?.copyText)await native.copyText(text);
  else if(navigator.clipboard?.writeText)await navigator.clipboard.writeText(text);
  else{const selection=window.getSelection();const range=document.createRange();range.selectNodeContents(content);selection.removeAllRanges();selection.addRange(range);document.execCommand('copy');selection.removeAllRanges();}
  button.dataset.copied='true';button.setAttribute('aria-label','Copied');button.title='Copied';
  clearTimeout(Number(button.dataset.copyTimer));button.dataset.copyTimer=String(setTimeout(()=>{button.dataset.copied='';button.setAttribute('aria-label','Copy message');button.title='Copy message';},1400));
 }catch{button.dataset.copyError='true';button.setAttribute('aria-label','Copy failed');button.title='Copy failed';setTimeout(()=>{button.dataset.copyError='';button.setAttribute('aria-label','Copy message');button.title='Copy message';},1400);}
}
rail.addEventListener('click',event=>{const button=event.target.closest?.('[data-copy-message]');if(button)void copyMessage(button);});
rail.addEventListener('click',event=>{const link=event.target.closest?.('[data-message-link]');if(!link)return;event.preventDefault();if(native?.openExternal)void native.openExternal(link.href);});
function showStatus(text){transcript.status(text);syncTranscript();}

const bodyActivity=new BodyActivity();let lastEscape=-Infinity;
let nativeBusy=false,connected=false,received="",pendingText="",visualRequest=null,openingPrelude=null,launchActive=false;
const bodyDock=new BodyDock(),startupHome=new StartupHome();bodyDock.phase="centered";let manualDisplay=false,homeMode="nova";
const motion=matchMedia('(prefers-reduced-motion: reduce)');
let simulated=null,legacyAttempted=false;
let renderer=null,entries=[],index=0,elapsed=0,last=0,lastDraw=0,heldForm=2,holdMouth=false,transition={from:2,to:2,blend:1},targetForm=2,lip=0,mouth=[...POSES.rest],running=false;
let view={yaw:0,pitch:0},targetView={yaw:0,pitch:0},drag=null,manual=false;
const quality=new FrameQuality({initial:.78,min:.40,max:.90});
function fallbackMode(){renderer=null;canvas.hidden=true;fallback.hidden=false;}
function activateLegacy(){
 if(!legacyAttempted){legacyAttempted=true;try{renderer=createRenderer(canvas);}catch{fallbackMode();}}
 canvas.hidden=!renderer;fallback.hidden=!!renderer;
}
function selectSurface(useMesh){
 const show=!!simulated&&useMesh;simulated?.setActive(show);meshCanvas.hidden=!show;
 if(show){canvas.hidden=true;fallback.hidden=true;}else activateLegacy();
 return show;
}
function reset(){running=false;entries=[];index=0;elapsed=0;targetForm=heldForm;projection.hidden=true;projection.textContent='';}
function show(i){index=i;elapsed=0;targetForm=heldForm;projection.textContent=entries[i];projection.hidden=false;}
// The visual home stays minimal; native Powers owns real chat execution.
function start(message){entries=chunks(message);if(!entries.length)return false;running=true;manualDisplay=false;manual=false;targetView={yaw:0,pitch:0};last=performance.now();show(0);return true;}
function buttonState(){const hasDraft=!!input.value.trim();send.disabled=!nativeBusy&&!hasDraft;send.textContent=nativeBusy&&!hasDraft?'Stop':'Send';send.setAttribute('aria-label',nativeBusy&&!hasDraft?'Stop current Powers task':'Send message');}
let transitionAudio=null;
async function unlockTransitionAudio(){try{const AudioCtor=window.AudioContext||window.webkitAudioContext;if(!AudioCtor)return;transitionAudio??=new AudioCtor();if(transitionAudio.state==='suspended')await transitionAudio.resume();}catch{}}
function playTransitionSound(kind){if(!transitionAudio||transitionAudio.state!=='running')return;const now=transitionAudio.currentTime;const dissolve=kind==='dissolve';const oscillator=transitionAudio.createOscillator();const gain=transitionAudio.createGain();oscillator.type=dissolve?'sine':'triangle';oscillator.frequency.setValueAtTime(dissolve?620:180,now);oscillator.frequency.exponentialRampToValueAtTime(dissolve?120:760,now+(dissolve?.42:.32));gain.gain.setValueAtTime(.0001,now);gain.gain.exponentialRampToValueAtTime(.045,now+.025);gain.gain.exponentialRampToValueAtTime(.0001,now+(dissolve?.46:.36));oscillator.connect(gain).connect(transitionAudio.destination);oscillator.start(now);oscillator.stop(now+(dissolve?.48:.38));}
function slashCommandText(text){
 const match=String(text||'').trim().match(/^\/([^\s]+(?:\s+[^\s]+)?)\s*(.*)$/s);if(!match)return text;
 const item=slashItems.find(entry=>entry.command.toLowerCase()===match[1].toLowerCase()||entry.command.toLowerCase()===match[1].toLowerCase()+' '+(match[2]||'').split(/\s+/)[0].toLowerCase());
 if(!item)return text;const rest=item.command.startsWith('skill ')?match[2].replace(/^\S+\s*/,''):match[2];
 return item.command.startsWith('skill ')?`Use the skill ${item.label} for this task.${rest?` ${rest}`:''}`:`Use the ${item.command} engine for this task.${rest?` ${rest}`:''}`;
}
function closeSlashMenu(){slashOpen=false;if(slashMenu)slashMenu.hidden=true}
function renderSlashMenu(){
 if(!slashMenu)return;const query=input.value.slice(1).toLowerCase();slashVisible=slashItems.filter(item=>`${item.command} ${item.label} ${item.detail}`.toLowerCase().includes(query)).slice(0,80);slashMenu.replaceChildren();
 if(!slashVisible.length){closeSlashMenu();return}slashIndex=Math.min(slashIndex,slashVisible.length-1);slashOpen=true;slashMenu.hidden=false;const header=document.createElement('div');header.className='slash-menu-header';header.textContent='Engines and skills · use ↑ ↓ or click';slashMenu.append(header);
 slashVisible.forEach((item,index)=>{const button=document.createElement('button');button.type='button';button.className='slash-menu-item';button.setAttribute('role','option');button.setAttribute('aria-selected',String(index===slashIndex));const command=document.createElement('span');command.className='slash-command';command.textContent='/'+item.command;const type=document.createElement('span');type.className='slash-type';type.textContent=item.command.startsWith('skill ')?'SKILL':'ENGINE';const detail=document.createElement('span');detail.className='slash-detail';detail.textContent=item.detail||'';button.append(command,type,detail);button.onmouseenter=()=>{slashIndex=index;renderSlashMenu()};button.onclick=()=>{input.value='/'+item.command+' ';input.focus();closeSlashMenu();buttonState()};slashMenu.append(button)});
}
async function updateSlashMenu(){
 if(!input.value.startsWith('/')||input.value.includes('\n')){closeSlashMenu();return}
 if(!slashCatalogLoaded){try{const catalog=await native?.slashCatalog?.();slashItems=[...(catalog?.engines||[]),...(catalog?.skills||[])];slashCatalogLoaded=true}catch{slashCatalogLoaded=true}}
 slashIndex=0;renderSlashMenu();
}
function temporary(text){reset();projection.textContent=text;projection.hidden=false;feedback.textContent=text;}
function nativePost(type,fields={}){native?.postMessage({type,...fields});}
function stopCurrent(){
 if(openingPrelude&&!openingPrelude.finished){openingPrelude.cancel();openingPrelude=null;launchActive=false;nativeBusy=false;manualDisplay=false;holdMouth=false;reset();if(!input.value&&pendingText){input.value=pendingText;pendingText='';}buttonState();showStatus('Opening cancelled before dispatch. No app opened.');return;}
 bodyActivity.cancel();nativePost('cancel');
}
window.powersNativeEvent=(event)=>{
 if(!event||typeof event.type!=='string')return;
 bodyActivity.on(event,performance.now());
 switch(event.type){
  case 'connection':
   connected=event.connected===true;input.placeholder=connected?'Message Powers':'Message Powers · offline';
   feedback.textContent=connected?'Local Powers service responded.':'Powers service unavailable.';
   break;
  case 'state':
   nativeBusy=true;buttonState();if(!received)temporary(String(event.message||'Powers is working…'));break;
  case 'browser-frame': {
   if(typeof event.data!=='string'||!/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(event.data)||event.data.length>7200000)break;
   $('live-browser').src=event.data;$('live-browser').hidden=false;
   stage.classList.toggle('browser-live',true);launchActive=false;manualDisplay=false;simulated?.setActive(false);
   break;
  }
  case 'browser-close':
   $('live-browser').hidden=true;$('live-browser').removeAttribute('src');stage.classList.toggle('browser-live',false);break;
  case 'native-handoff': {
   const state=event.state;
   if(!['preparing','live','unavailable','returned'].includes(state))break;
   nativeHandoffState=state;
   stage.classList.toggle('handoff-out',state==='live');
   if(state==='live'){launchActive=false;manualDisplay=false;simulated?.setActive(false);}
   if(state==='preparing'){
    feedback.textContent='Verifying the real native application window.';
   } else if(state==='live'){
    const app=String(event.app||'the application').slice(0,100);
    showStatus('Live Mac app: '+app+'. Use Command-Tab to return to Powers.');
   } else if(state==='unavailable'){
    launchActive=false;manualDisplay=false;holdMouth=false;reset();showStatus('Powers could not verify a visible local app window. No substitute window was created.');
   } else {
    launchActive=false;manualDisplay=false;heldForm=2;holdMouth=false;targetForm=2;reset();
    feedback.textContent='Powers Liquid is available.';
   }
   break;
  }
  case 'work-start': workMirror.workStart(event.tool,event.detail);syncWork();narrateWorkStart(event.tool,event.detail);break;
  case 'work-result': workMirror.workResult(event.tool,event.ok,event.status);for(const result of event.results??[])workMirror.append('summary',result);syncWork();narrateWorkResult(event.tool,event.ok,event.status);break;
  case 'terminal-start': terminal.start(event.command,event.tool);syncTerminal();speakReply('I’m starting a terminal command.');break;
  case 'terminal-started': terminal.began();syncTerminal();break;
  case 'terminal-output': terminal.output(event.channel,event.text);syncTerminal();break;
  case 'terminal-result': terminal.result(event.ok,event.summary,event.status,event.exitCode);syncTerminal();speakReply(`The terminal command ${event.ok===false?'finished with an error':'finished'}.`);break;
  case 'chat-final':
   if(typeof event.text==='string'){transcript.push('powers',event.text);syncTranscript();speakReply(event.text);}
   break;
  case 'chat-failure': showStatus(String(event.message||'Chat reply failed.'));break;
  case 'task-queued': showStatus(String(event.message||'Task queued behind the current work.'));break;
  case 'delta':
   if(visualRequest)break;
   if(typeof event.text==='string'){
    transcript.delta(event.text);syncTranscript();
    received=(received+event.text).slice(-12000);const parts=chunks(received);const recent=parts[parts.length-1];
    if(recent&&!launchActive){entries=[recent];running=true;manualDisplay=false;last=performance.now();show(0);}
   }
   break;
  case 'reset': received='';transcript.resetReply();syncTranscript();temporary('Powers is working…');break;
  case 'final':
   if(visualRequest){const name=visualRequest;visualRequest=null;received='';pendingText='';
    try{simulated.geometryShape(event.text);heldForm=30;holdMouth=false;manualDisplay=true;reset();showStatus('Powers supplied particle geometry: '+name+'.');}
    catch{try{simulated.textShape(name);heldForm=30;holdMouth=false;manualDisplay=true;reset();}catch{}showStatus('Powers did not return valid object geometry; showing the name as particle text.');}
    break;}
   if(typeof event.text==='string'){transcript.final(event.text);syncTranscript();received='';pendingText='';if(!launchActive&&nativeHandoffState!=='live'&&!start(event.text))temporary('Powers returned an empty reply.');feedback.textContent='Powers returned a real reply.';}
   break;
  case 'failure':
   if(visualRequest){visualRequest=null;}
   openingPrelude=null;launchActive=false;manualDisplay=false;holdMouth=false;nativeHandoffState='returned';stage.classList.toggle('handoff-out',false);
   terminal.clear();syncTerminal();workMirror.clear();syncWork();
   received='';showStatus(String(event.message||'Powers connection failed.'));temporary(String(event.message||'Powers connection failed.'));
   // Never submit again automatically. Keep the draft for a deliberate new send.
   if(!input.value&&pendingText){input.value=pendingText;pendingText='';}
   break;
  case 'idle': terminal.clear();syncTerminal();workMirror.clear();syncWork();nativeBusy=false;buttonState();
   if(launchActive&&nativeHandoffState!=='preparing'){launchActive=false;manualDisplay=false;reset();showStatus('Powers finished; no real local app window was verified.');}break;
 }
};
window.powersElectron?.subscribe(window.powersNativeEvent);
// Like OpenUltron's operator interruption, a deliberate double Escape
// stops Powers without making a particle drag cancel useful work.
document.addEventListener('keydown',event=>{if(event.key!=='Escape'||!nativeBusy||event.repeat||event.isComposing)return;const now=performance.now();if(doubleEscape(lastEscape,now)){lastEscape=-Infinity;event.preventDefault();stopCurrent();}else lastEscape=now;});
send.addEventListener('click',event=>{if(nativeBusy&&!input.value.trim()){event.preventDefault();stopCurrent();}});
form.addEventListener('submit',event=>{
 event.preventDefault();
 void unlockTransitionAudio();
 const value=cleanMessage(input.value);if(!value.ok){feedback.textContent=value.error;return;}
 const dispatchText=slashCommandText(value.text);
 // Computer actions need the task worker so they can reach the real Mac tools.
 // Ordinary chat stays on the conversation lane and does not gain tool access.
 const taskRequest=isTaskRequest(value.text);
 if(nativeBusy){
  if(taskRequest){transcript.startUser(value.text);syncTranscript();input.value='';input.style.height='';buttonState();nativePost('chat',{text:dispatchText,lane:'task'});showStatus('Task queued behind the current work.');return;}
  transcript.startUser(value.text);syncTranscript();input.value='';input.style.height='';buttonState();nativePost('chat',{text:dispatchText,lane:'conversation'});return;
 }

 transcript.startUser(value.text);syncTranscript();
 input.value='';input.style.height='';
 const waterCommands={'water splash':'splash','pause water':'pause','resume water':'resume','rotate water':'rotate','reset water':'reset','slow water':'slow','normal water speed':'normal'};
 const key=value.text.toLowerCase().trim().replace(/[.!?]+$/,'');
 const overlay=overlayCommand(key);if(overlay){
  if(overlay==='body'||overlay==='messages')bodyFront=overlay==='body';else messagesVisible=overlay==='show';
  input.value='';input.style.height='';buttonState();showStatus(overlay==='body'?'Powers is in front of the messages.':overlay==='messages'?'Messages are in front of Powers.':overlay==='show'?'Messages shown.':'Messages hidden.');return;
 }
 if(['fluid home','show fluid dock','fluid dock'].includes(key)){homeMode=startupHome.choose('fluid');manualDisplay=false;holdMouth=false;reset();input.value='';input.style.height='';buttonState();showStatus('Fluid dock home selected.');return;}
 if(['nova home','back to nova','return to nova','show nova'].includes(key)){homeMode=startupHome.choose('nova');manualDisplay=false;holdMouth=false;reset();input.value='';input.style.height='';buttonState();showStatus('NOVA is the resting body.');return;}
 if(homeCommand(value.text)){manualDisplay=false;holdMouth=false;reset();input.value='';input.style.height='';buttonState();showStatus(homeMode==='nova'?'Returning to NOVA.':'Powers is returning to its dock.');return;}
 if(key==="fluid engine"&&simulated?.engineStatus){const info=simulated.engineStatus();showStatus("Fluid engine: "+info.engine+" · "+info.physicsParticles+" simulated / "+info.visibleParticles+" visible particles."+(info.reason?" Fallback reason: "+info.reason:""));input.value="";input.style.height="";buttonState();return;}
 const color=typeof PowersWater!=='undefined'?PowersWater.colorCommand(key):null;
 if(color&&simulated?.setColor){simulated.setColor(color);input.value='';input.style.height='';buttonState();showStatus('Particle color: '+color);return;}
 if(simulated&&Object.hasOwn(waterCommands,key)){
  simulated[waterCommands[key]]();heldForm=2;holdMouth=false;manualDisplay=true;reset();input.value='';input.style.height='';buttonState();
  showStatus('Local water control: '+key);return;
 }
 const route=commandRoute(value.text);
 if(route==='hold'){showStatus('No action taken. Try “make a heart”, “build a website”, or “open Terminal”.');return;}
 const visual=route?.shape??shapeCommand(value.text);
 if(visual){
  input.value='';input.style.height='';buttonState();
  if(visual.unsupported){
   if(simulated?.textShape){try{simulated.textShape(visual.unsupported);heldForm=30;holdMouth=false;manualDisplay=true;reset();manual=false;showStatus('Particle text: '+visual.unsupported+'. No 3D object model is available for this name.');return;}catch{}}
   showStatus('Shape not available: '+visual.unsupported+'. Try water, sphere, heart, car, mouth, chrome, browser, folder, calculator, terminal or document.');
   return;
  }
  holdMouth=visual.id===18;heldForm=holdMouth?2:visual.id;manualDisplay=true;
  reset();manual=false;targetView={yaw:0,pitch:0};
  showStatus('Local shape: '+visual.name+'. Click-hold dots to drag; Shift-drag rotates.');return;
 }
 const appIntent=launchIntent(value.text);
 if(appIntent){
  heldForm=appIntent.form;holdMouth=false;manualDisplay=true;reset();manual=false;nativeHandoffState='returned';stage.classList.toggle('handoff-out',false);
  input.value='';input.style.height='';
  if(native){launchActive=true;nativeBusy=true;received='';pendingText=value.text;openingPrelude=new LaunchPrelude(value.text,appIntent,{hold:motion.matches?0:550});buttonState();showStatus('Forming '+appIntent.name+' before opening the real app.');}
  else{buttonState();showStatus('Particle preview of '+appIntent.name+'. Powers is offline; no real app was opened.');}
  return;
 }
 if(native){
  launchActive=false;nativeHandoffState='returned';stage.classList.toggle('handoff-out',false);nativeBusy=true;received='';pendingText=value.text;input.value='';input.style.height='';
  // Build/create requests must preserve the current particle body while Powers works.
  // Only ordinary chat needs the connection placeholder/reset transition.
  if(taskRequest){showStatus('Connecting to Powers while keeping the current form.');buttonState();nativePost('chat',{text:dispatchText,lane:'task'});}
  else{nativeBusy=false;buttonState();nativePost('chat',{text:dispatchText,lane:'conversation'});}
 }else{
  manualDisplay=false;holdMouth=false;reset();input.value='';input.style.height='';feedback.textContent='Powers is not connected.';showStatus('Powers is offline. No live reply received. Connect the existing Powers CLI service on your Mac.');buttonState();
 }
});
input.addEventListener('input',()=>{buttonState();input.style.height='auto';input.style.height=Math.min(120,input.scrollHeight)+'px';void updateSlashMenu();});
input.addEventListener('keydown',event=>{
 if(slashOpen&&(event.key==='ArrowDown'||event.key==='ArrowUp')){event.preventDefault();slashIndex=(slashIndex+(event.key==='ArrowDown'?1:-1)+Math.max(1,slashVisible.length))%Math.max(1,slashVisible.length);renderSlashMenu();return}
 if(slashOpen&&event.key==='Enter'&&!event.shiftKey&&!event.isComposing){event.preventDefault();const choice=slashMenu?.querySelectorAll('.slash-menu-item')[slashIndex];if(choice)choice.click();return}
 if(slashOpen&&event.key==='Escape'){event.preventDefault();closeSlashMenu();return}
 if(event.key==='Enter'&&!event.shiftKey&&!event.isComposing){event.preventDefault();form.requestSubmit();}else if(event.key==='Escape'&&!nativeBusy){manualDisplay=false;holdMouth=false;reset();feedback.textContent='Projection cleared.';}
});
buttonState();
if(native){input.placeholder='Connecting to Powers…';nativePost('status');}
// Touch/mouse orbit with pointer capture; keyboard gives equivalent access.
canvas.addEventListener('pointerdown',e=>{if(e.button!==0||drag)return;manual=true;drag={id:e.pointerId,x:e.clientX,y:e.clientY};canvas.setPointerCapture(e.pointerId);});
canvas.addEventListener('pointermove',e=>{if(!drag||e.pointerId!==drag.id)return;targetView=dragOrbit(targetView,e.clientX-drag.x,e.clientY-drag.y);drag.x=e.clientX;drag.y=e.clientY;});
function endDrag(e){if(drag&&e.pointerId===drag.id){drag=null;}}
canvas.addEventListener('pointerup',endDrag);canvas.addEventListener('pointercancel',endDrag);canvas.addEventListener('lostpointercapture',endDrag);
canvas.addEventListener('dblclick',()=>{manual=false;targetView={yaw:0,pitch:0};});
canvas.addEventListener('keydown',e=>{const dirs={ArrowLeft:[-25,0],ArrowRight:[25,0],ArrowUp:[0,-25],ArrowDown:[0,25]};if(Object.prototype.hasOwnProperty.call(dirs,e.key)){e.preventDefault();manual=true;targetView=dragOrbit(targetView,...dirs[e.key]);}else if(e.key==='Home'){e.preventDefault();manual=false;targetView={yaw:0,pitch:0};}});

// The live particle fluid owns idle water; the established SDF renderer
// is loaded on demand for explicit object shapes and whole-mouth articulation.
try{
 if(typeof PowersWater!=='undefined'&&meshCanvas&&typeof meshCanvas.getBoundingClientRect==='function'){
  meshCanvas.hidden=false;
  simulated=PowersWater.createDotBody(meshCanvas,{interactionSurface:stage,onFrame:({voxelCount,voxelBlend,grabbing,grabCount,lastGrabCount,grabDX,grabDY,peakGrabDistance,hoverContact,hoverStrength,hoverX,hoverY,morphProgress,lifted,particles,physicsParticles,steps,paused,shape,engine,engineReason})=>{meshCanvas.dataset.voxelCount=String(voxelCount);meshCanvas.dataset.voxelBlend=String(voxelBlend);meshCanvas.dataset.grabbing=String(grabbing);meshCanvas.dataset.grabCount=String(grabCount);meshCanvas.dataset.lastGrabCount=String(lastGrabCount);meshCanvas.dataset.grabDX=String(grabDX);meshCanvas.dataset.grabDY=String(grabDY);meshCanvas.dataset.peakGrabDistance=String(peakGrabDistance);meshCanvas.dataset.hoverContact=String(hoverContact);meshCanvas.dataset.hoverStrength=String(hoverStrength);meshCanvas.dataset.hoverX=String(hoverX);meshCanvas.dataset.hoverY=String(hoverY);meshCanvas.dataset.lifted=String(lifted);meshCanvas.dataset.morphProgress=String(morphProgress);meshCanvas.dataset.particles=String(particles);meshCanvas.dataset.physicsParticles=String(physicsParticles);meshCanvas.dataset.steps=String(steps);meshCanvas.dataset.paused=String(paused);meshCanvas.dataset.shape=String(shape);meshCanvas.dataset.engine=engine;meshCanvas.dataset.engineReason=engineReason;},onError:()=>{simulated=null;meshCanvas.hidden=true;activateLegacy();}});
 }
}catch{simulated=null;meshCanvas.hidden=true;}
selectSurface(!!simulated);
meshCanvas?.addEventListener('webglcontextlost',event=>{event.preventDefault();simulated?.dispose();simulated=null;meshCanvas.hidden=true;activateLegacy();});
window.addEventListener?.('pagehide',()=>simulated?.dispose());
canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();fallbackMode();});
document.addEventListener('visibilitychange',()=>{last=performance.now();startupHome.suspend();});
function frame(now){
 requestAnimationFrame(frame);if(document.hidden)return;
 const dt=Math.min(1000,Math.max(0,now-last));last=now;
 // Start the hold after the initial particle frame is actually drawn.
 if(!simulated||meshCanvas.dataset.particles)homeMode=startupHome.advance(now);
 stage.dataset.homeMode=homeMode;
 const revealing=nativeHandoffState==='live';
 const activity=bodyActivity.read(now,{replyMotion:running&&!visualRequest,opening:!!openingPrelude});
 stage.dataset.activity=activity;
 simulated?.setActivity?.(activity,activityStrength(activity));
 const dock=bodyDock.advance(now,(!revealing&&(homeMode==="nova"||running||manualDisplay)),motion.matches);
 stage.classList.toggle('particle-docked',dock.docked);stage.dataset.bodyPhase=dock.phase;
 simulated?.setDocked?.(dock.docked);simulated?.setPhase?.(dock.phase);
 if(openingPrelude){const expected=openingPrelude.intent.form;const rendered=!!simulated&&(Number(meshCanvas.dataset.shape)===expected&&Number(meshCanvas.dataset.lifted)>.995&&Number(meshCanvas.dataset.morphProgress)>.995);const request=openingPrelude.observe(now,dock.canTransform,rendered);if(request){openingPrelude=null;nativePost('chat',{text:request});}}
 let pose='rest',speaking=false,concept=null;
 const mouthReady=!simulated||(Number(meshCanvas.dataset.shape)===18&&Number(meshCanvas.dataset.morphProgress)>.95);
 if(running&&!revealing&&dock.canTransform&&mouthReady){elapsed+=dt;const duration=durationFor(entries[index]);if(elapsed>=duration){if(index+1<entries.length)show(index+1);else if(nativeBusy){running=false;targetForm=heldForm;}else reset();}
 if(running){const cue=poseForText(entries[index],elapsed/durationFor(entries[index]));pose=cue.pose;speaking=!!cue.word;concept=typeof PowersWater!=='undefined'?PowersWater.spokenConcept(cue.word):null;}}
 if(!$('live-browser').hidden||revealing){simulated?.setActive(false);return;}
 if(now-lastDraw<55)return;
 const interval=lastDraw?now-lastDraw:55;lastDraw=now;const animate=!motion.matches;
 const scale=quality.record(interval);
 if(!manual){targetView=running||!animate?{yaw:0,pitch:0}:{yaw:.33*Math.sin(now*.00048),pitch:.15*Math.sin(now*.00039)};}
 view=easeOrbit(view,targetView,animate?.18:1);
 const activeForm=dock.canTransform&&!revealing?(manualDisplay?targetForm:homeMode==='nova'?33:targetForm):6;
 const transitionFrom=transition.to;transition=retargetShape(transition,activeForm);if(transitionFrom!==activeForm)playTransitionSound(activeForm===6||transitionFrom===6?'dissolve':'transform');
 transition.blend=animate?Math.min(1,transition.blend+interval/650):1;
 const mouthActive=dock.canTransform&&!revealing&&(running||holdMouth);
 lip=animate?lip+((mouthActive?1:0)-lip)*.25:(mouthActive?1:0);
 const target=holdMouth&&!running?POSES.AI:POSES[pose]??POSES.rest;mouth=mouth.map((x,i)=>animate?x+(target[i]-x)*.5:target[i]);
 if(simulated?.setForm){selectSurface(true);
 const rising=dock.phase==='rising';const visualForm=dock.canTransform?(holdMouth||running?18:activeForm):rising?(holdMouth||running?18:manualDisplay?targetForm:homeMode==='nova'?33:31):31;
 simulated.setForm(visualForm,mouth[0],rising&&running?.09:mouth[1]);return;}
 if(activeForm===33&&!mouthActive&&!simulated){canvas.hidden=true;fallback.hidden=false;fallback.dataset.shape='33';return;}
 if(selectSurface(activeForm===2&&!mouthActive&&lip<.06&&transition.blend>=.9999))return;
 if(renderer){canvas.hidden=false;fallback.hidden=true;}
 if(renderer){try{renderer(now/1000,transition,0,animate,lip,mouth,{...view,scale});}catch{fallbackMode()}}else {
  fallback.dataset.shape=lip>.5?'mouth':String(activeForm);
  fallback.style.setProperty('--mouth-open',String(Math.max(.02,mouth[1]*2.5)));
  fallback.style.setProperty('--mouth-width',String(.65+mouth[0]));
 }
}
requestAnimationFrame(frame);
