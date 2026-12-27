import { readFile, writeFile, stat } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { resolve } from 'node:path';
import { verifyRenderer } from './build-contract.mjs';

const approvedPath = resolve('build/approved/index.html');
const fallbackPath = resolve('build/web/index.html');
let sourcePath = approvedPath;
try { await stat(sourcePath); } catch { sourcePath = fallbackPath; }
const outputPath = resolve('build/web/index.html');
const approved = await verifyRenderer(sourcePath);
let html = await readFile(sourcePath, 'utf8');
const marker = 'NOVA_LIVE_NARRATION_ENGINE_V1';
const slashPickerCss = '.slash-menu{position:fixed;left:50%;bottom:calc(env(safe-area-inset-bottom) + 82px);transform:translateX(-50%);width:min(calc(100% - 24px),720px);max-height:min(46vh,360px);overflow:auto;padding:6px;background:#111718f5;border:1px solid #3a4b4e;border-radius:14px;box-shadow:0 14px 44px #000d;z-index:20;backdrop-filter:blur(12px)}.slash-menu[hidden]{display:none}.slash-menu-header{padding:7px 10px;color:#9eafb3;font-size:11px;letter-spacing:.04em;text-transform:uppercase}.slash-menu-item{display:grid;grid-template-columns:auto 1fr;gap:3px 10px;width:100%;padding:8px 10px;border:0;border-radius:8px;background:transparent;color:#eaf6f5;text-align:left;cursor:pointer;font:inherit}.slash-menu-item:hover,.slash-menu-item[aria-selected="true"]{background:#263b3d}.slash-menu-item .slash-command{color:#91e5df;font:600 13px ui-monospace,SFMono-Regular,Menlo,monospace}.slash-menu-item .slash-type{color:#9aabb0;font-size:11px}.slash-menu-item .slash-detail{grid-column:2;color:#91a2a5;font-size:11px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}';
const bridge = String.raw`
// ${marker}: behavior bridge only. The approved 3D renderer and layout remain unchanged.
function copyMessageButton(row){
 const button=document.createElement('button');button.type='button';button.className='copy-message';button.setAttribute('aria-label','Copy message');button.title='Copy message';button.setAttribute('data-copy-message','');row.append(button);return button;
}
let transitionAudio=null;
async function unlockTransitionAudio(){try{const AudioCtor=window.AudioContext||window.webkitAudioContext;if(!AudioCtor)return;transitionAudio??=new AudioCtor();if(transitionAudio.state==='suspended')await transitionAudio.resume()}catch{}}
async function playTransitionSound(kind){await unlockTransitionAudio();if(!transitionAudio||transitionAudio.state!=='running')return;const now=transitionAudio.currentTime;const dissolve=kind==='dissolve';const oscillator=transitionAudio.createOscillator();const gain=transitionAudio.createGain();oscillator.type=dissolve?'sine':'triangle';oscillator.frequency.setValueAtTime(dissolve?620:180,now);oscillator.frequency.exponentialRampToValueAtTime(dissolve?120:760,now+(dissolve?.42:.32));gain.gain.setValueAtTime(.0001,now);gain.gain.exponentialRampToValueAtTime(.12,now+.025);gain.gain.exponentialRampToValueAtTime(.0001,now+(dissolve?.46:.36));oscillator.connect(gain).connect(transitionAudio.destination);oscillator.start(now);oscillator.stop(now+(dissolve?.48:.38));}
document.addEventListener('pointerdown',()=>void unlockTransitionAudio(),{passive:true});
async function copyTranscriptMessage(button){
 const row=button.closest('article');const content=row?.querySelector('p');if(!content)return;const text=content.textContent||'';if(!text)return;
 try{
  if(native?.copyText)await native.copyText(text);
  else if(navigator.clipboard?.writeText)await navigator.clipboard.writeText(text);
  else{const selection=window.getSelection();const range=document.createRange();range.selectNodeContents(content);selection.removeAllRanges();selection.addRange(range);document.execCommand('copy');selection.removeAllRanges();}
  button.dataset.copied='true';button.setAttribute('aria-label','Copied');button.title='Copied';clearTimeout(Number(button.dataset.copyTimer));button.dataset.copyTimer=String(setTimeout(()=>{button.dataset.copied='';button.setAttribute('aria-label','Copy message');button.title='Copy message';},1400));
 }catch{button.dataset.copyError='true';button.setAttribute('aria-label','Copy failed');button.title='Copy failed';setTimeout(()=>{button.dataset.copyError='';button.setAttribute('aria-label','Copy message');button.title='Copy message';},1400);}
}
rail.addEventListener('click',event=>{const button=event.target.closest?.('[data-copy-message]');if(button)void copyTranscriptMessage(button);});
function linkifyTranscriptMessage(content,text){
 const value=String(text??''),rules=[
  ['url',/\bhttps?:\/\/[^\s<]+/gi,v=>v.replace(/[),.;!?]+$/,'')],
  ['email',/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi,v=>'mailto:'+v],
  ['phone',/(?<![\w])(?:\+?1[\s.-]?)?(?:\(\d{3}\)|\d{3})[\s.-]\d{3}[\s.-]\d{4}\b/g,v=>'tel:'+v.replace(/[^\d+]/g,'')],
  ['address',/\b\d{1,6}\s+[A-Za-z0-9.'-]+(?:\s+[A-Za-z0-9.'-]+){0,5}\s+(?:Street|St|Avenue|Ave|Road|Rd|Boulevard|Blvd|Drive|Dr|Lane|Ln|Way|Court|Ct|Place|Pl|Parkway|Pkwy|Highway|Hwy|Terrace|Ter|Circle|Cir)\b(?:,\s*[A-Za-z .'-]+(?:,\s*[A-Z]{2})?(?:\s+\d{5}(?:-\d{4})?)?)?/gi,v=>'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(v)],
  ['business',/\b[A-Z][\w&.'-]*(?:\s+[A-Z][\w&.'-]*){0,4}\s+(?:LLC|Inc\.?|Corporation|Corp\.?|Company|Co\.?|Cafe|Café|Restaurant|Hotel|Bank|Pharmacy|Market|Studio|Salon|Auto|Church|School|Hospital|Services|Realty|Real Estate)\b/g,v=>'https://www.google.com/search?q='+encodeURIComponent(v)]
 ];
 const hits=[];for(const [kind,re,make] of rules)for(const hit of value.matchAll(re))hits.push({start:hit.index,end:hit.index+hit[0].length,text:hit[0],kind,href:make(hit[0])});
 hits.sort((a,b)=>a.start-b.start||b.end-a.end);const selected=[];let end=0;for(const hit of hits)if(hit.start>=end){selected.push(hit);end=hit.end}
 content.replaceChildren();let cursor=0;for(const hit of selected){if(hit.start>cursor)content.append(document.createTextNode(value.slice(cursor,hit.start)));const link=document.createElement('a');link.className='message-link';link.href=hit.href;link.textContent=hit.text;link.dataset.linkKind=hit.kind;link.setAttribute('data-message-link','');link.title=hit.kind==='address'?'Open in Maps':hit.kind==='business'?'Search this business':'Open '+hit.kind;content.append(link);cursor=hit.end}if(cursor<value.length)content.append(document.createTextNode(value.slice(cursor)));
}
function renderTranscriptMessage(content,text){
 const lines=String(text??'').split(/\r?\n/);content.replaceChildren();let i=0;
 while(i<lines.length){
  if(!lines[i].trim()){i++;continue}
  if(/^\x60\x60\x60/.test(lines[i].trim())){const pre=document.createElement('pre');pre.className='message-code';i++;const code=[];while(i<lines.length&&!/^\x60\x60\x60/.test(lines[i].trim()))code.push(lines[i++]);if(i<lines.length)i++;pre.textContent=code.join('\n');content.append(pre);continue}
  const bullet=/^\s*[-*•]\s+/.test(lines[i]),numbered=/^\s*\d+[.)]\s+/.test(lines[i]);
  if(bullet||numbered){const list=document.createElement(numbered?'ol':'ul');list.className='message-list';while(i<lines.length&&(numbered?/^\s*\d+[.)]\s+/:/^\s*[-*•]\s+/).test(lines[i])){const item=document.createElement('li');linkifyTranscriptMessage(item,lines[i].replace(numbered?/^\s*\d+[.)]\s+/:/^\s*[-*•]\s+/,''));list.append(item);i++;}content.append(list);continue}
  const block=document.createElement('div');block.className='message-block';linkifyTranscriptMessage(block,lines[i]);content.append(block);i++;
 }
}
rail.addEventListener('click',event=>{const link=event.target.closest?.('[data-message-link]');if(!link)return;event.preventDefault();if(native?.openExternal)void native.openExternal(link.href);});
const transcriptCopyStyle=document.createElement('style');transcriptCopyStyle.textContent='.transcript article .copy-message{display:inline-grid;place-items:center;width:26px;height:26px;margin:1px 0 0 7px;padding:0;border:1px solid #536266;border-radius:6px;background:#12191b;color:#b8c6c9;vertical-align:top;cursor:pointer;opacity:.95;transition:color .16s ease,background .16s ease,border-color .16s ease}.transcript article .copy-message:hover,.transcript article .copy-message:focus-visible{color:#eafffc;background:#203033;border-color:#90e3dc;opacity:1}.transcript article .copy-message:focus-visible{outline:1px solid #90e3dc;outline-offset:2px}.transcript article .copy-message:before{content:"⧉";font-size:19px;line-height:1;font-weight:500}.transcript article .copy-message[data-copied="true"]{color:#90e3dc}.transcript article .copy-message[data-copied="true"]:before{content:"✓";font-size:17px;font-weight:700}.transcript article .copy-message[data-copy-error="true"]{color:#f0a5a5}.transcript article .message-link{color:#8fe5df;text-decoration:underline;text-decoration-color:#4c8d89;text-underline-offset:2px;overflow-wrap:anywhere;cursor:pointer}.transcript article .message-link:hover,.transcript article .message-link:focus-visible{color:#d5fffb;text-decoration-color:#d5fffb}.transcript article .message-link:focus-visible{outline:1px solid #90e3dc;outline-offset:2px;border-radius:2px}';document.head.append(transcriptCopyStyle);
const transcriptFormatStyle=document.createElement('style');transcriptFormatStyle.textContent='.transcript article .message-block{margin:0 0 8px}.transcript article .message-block:last-child{margin-bottom:0}.transcript article .message-list{margin:0 0 8px;padding-left:22px}.transcript article .message-list:last-child{margin-bottom:0}.transcript article .message-list li{padding-left:3px;margin:2px 0}.transcript article .message-code{margin:8px 0;padding:9px 10px;overflow:auto;border:1px solid #29383b;border-radius:7px;background:#0b1113;color:#c8f1ec;font:12px/1.5 ui-monospace,SFMono-Regular,Menlo,monospace;text-align:left;white-space:pre-wrap}';document.head.append(transcriptFormatStyle);
const slashPickerStyle=document.createElement('style');slashPickerStyle.textContent=${JSON.stringify(slashPickerCss)};document.head.append(slashPickerStyle);
const slashPicker=(()=>{const menu=document.createElement('section');menu.id='slash-menu';menu.className='slash-menu';menu.setAttribute('role','listbox');menu.setAttribute('aria-label','Engines and skills');menu.hidden=true;document.body.append(menu);let items=[],visible=[],index=0,loaded=false,open=false;
 function close(){open=false;menu.hidden=true}
 function render(){const query=input.value.slice(1).toLowerCase();visible=items.filter(item=>(item.command+' '+item.label+' '+(item.detail||'')).toLowerCase().includes(query)).slice(0,80);menu.replaceChildren();if(!visible.length){close();return}index=Math.min(index,visible.length-1);open=true;menu.hidden=false;const header=document.createElement('div');header.className='slash-menu-header';header.textContent='Engines and skills - use up down or click';menu.append(header);visible.forEach((item,itemIndex)=>{const button=document.createElement('button');button.type='button';button.className='slash-menu-item';button.setAttribute('role','option');button.setAttribute('aria-selected',String(itemIndex===index));const command=document.createElement('span');command.className='slash-command';command.textContent='/'+item.command;const type=document.createElement('span');type.className='slash-type';type.textContent=item.command.startsWith('skill ')?'SKILL':'ENGINE';const detail=document.createElement('span');detail.className='slash-detail';detail.textContent=item.detail||'';button.append(command,type,detail);button.onmouseenter=()=>{index=itemIndex;render()};button.onclick=()=>{input.value='/'+item.command+' ';input.focus();close();buttonState()};menu.append(button)})}
 async function update(){if(!input.value.startsWith('/')||input.value.includes('\n')){close();return}if(!loaded){try{const catalog=await native?.slashCatalog?.();items=[...(catalog?.engines||[]),...(catalog?.skills||[])];loaded=true}catch{loaded=true}}index=0;render()}
 input.addEventListener('input',()=>void update());input.addEventListener('keydown',event=>{if(!open)return;if(event.key==='ArrowDown'||event.key==='ArrowUp'){event.preventDefault();index=(index+(event.key==='ArrowDown'?1:-1)+Math.max(1,visible.length))%Math.max(1,visible.length);render()}else if(event.key==='Enter'&&!event.shiftKey&&!event.isComposing){event.preventDefault();menu.querySelectorAll('.slash-menu-item')[index]?.click()}else if(event.key==='Escape'){event.preventDefault();close()}});return{close}})();
const transcriptSyncOriginal=syncTranscript;
syncTranscript=function(){transcriptSyncOriginal();for(const entry of transcript.items){if(entry.role!=='user'&&entry.role!=='powers')continue;const row=rows.get(entry.id);if(!row)continue;if(!row.querySelector('[data-copy-message]'))copyMessageButton(row);const content=row.querySelector('p');if(content&&(content.textContent!==entry.text||!content.querySelector('[data-message-link]')))renderTranscriptMessage(content,entry.text);}};
const narrationSpeechQueue=[];let narrationSpeechDraining=false;
function narrationPlainText(value){return String(value??'').normalize('NFKC').replace(/\`\`\`[\s\S]*?\`\`\`/g,' ').replace(/\`([^\`]*)\`/g,'$1').replace(/https?:\/\/\S+/gi,' web link ').replace(/[\u0000-\u001f\u007f]/g,' ').replace(/[^\p{L}\p{N}\s.,!?']/gu,' ').replace(/\s+/g,' ').trim().slice(0,900)}
async function drainNarrationSpeech(){if(narrationSpeechDraining)return;narrationSpeechDraining=true;try{while(narrationSpeechQueue.length&&!muted){await speakReply(narrationSpeechQueue.shift())}}finally{narrationSpeechDraining=false}}
function speakNarration(text){const clean=narrationPlainText(text);if(clean&&!muted){narrationSpeechQueue.push(clean);void drainNarrationSpeech()}}
function showNarration(event){
 const status=narrationPlainText(event.status||'running');const doing=narrationPlainText(event.doing);const why=narrationPlainText(event.why);const using=narrationPlainText(event.using);const progress=narrationPlainText(event.progress);const result=narrationPlainText(event.result);const error=narrationPlainText(event.error);const next=narrationPlainText(event.next);
 // Spoken-only work summaries: do not add narration cards, status rows, or
 // progress text to the conversation. The existing work/terminal windows
 // remain the visual activity surface; this event is voice-only.
 const spoken=[];if(status==='failed')spoken.push('This step failed');else if(status==='blocked')spoken.push('This step is blocked');else if(status==='cancelled')spoken.push('This step was cancelled');else if(status==='completed')spoken.push('This step completed');if(doing)spoken.push('I am '+doing);if(why)spoken.push('because '+why);if(using)spoken.push('I am using '+using);if(progress)spoken.push('Progress is '+progress);if(result)spoken.push('The result is '+result);if(error)spoken.push('The error is '+error);if(next)spoken.push('Next I will '+next);if(!spoken.length)spoken.push(narrationPlainText(event.speak)||'Starting the next step');speakNarration(spoken.join('. ')+'.');
}
`;
// Keep the idle scene moving until sound is ready. Animation frames must
// never block playback, including when macOS throttles a background window.
const begin = html.indexOf(' const parts=text.trim().match(', html.indexOf('async function speakReply'));
const end = html.indexOf(' const node=source=ctx.createBufferSource()', begin);
const playback = 'node.onended=resolve;node.start()';
if (begin < 0 || end < 0 || !html.includes(playback)) throw Error('Voice playback markers missing');
html = html.slice(0, begin) + String.raw`
 const reply=text.trim();
 const lead=liveSession && reply.length>48 && reply.slice(0,43).match(/^.{8,41}?[.!?,;:](?=\s)|^[\s\S]{16,42}(?=\s)/);
 const tail=reply.slice(lead?lead[0].length:0).trim();
 const parts=tail.match(liveSession?/[\s\S]{1,96}(?:\s|$)|[\s\S]{1,96}/g:/[\s\S]{1,360}(?:\s|$)|[\s\S]{1,360}/g)||[];
 if(lead)parts.unshift(lead[0]);
 stage.dataset.speech='loading';speaker.textContent='…';
 async function prepare(part){
   try{
     const raw=await voice('say',part);
     if(id!==seq)return {};
     return {audio:await ctx.decodeAudioData(new Uint8Array(raw).buffer)};
   }catch(error){return {error}}
 }
 let ready=prepare(parts[0]);
 for(let index=0;index<parts.length;index++){
   const {audio,error}=await ready;
   if(id!==seq)return;
   if(!audio)throw error;
   speakingAudio=true;manualDisplay=true;holdMouth=true;homeMode=startupHome.choose('liquid');
` + html.slice(end);
html=html.replace(playback, playback+';if(index+1<parts.length)ready=prepare(parts[index+1])');
const audioStateMarker='let muted=false,ctx,source,meter,buf,seq=0,speakingAudio=false,mirror=false,recorder=null,stream=null;';
if(!html.includes(audioStateMarker))throw Error('Audio state marker missing');
html=html.replace(audioStateMarker,audioStateMarker+'\nlet speechBuffer=null,speechStartedAt=0,speechMouth=[.245,.012];');
const silenceMarker="function silence(){seq++;source?.stop();source=null;meter=null;speakingAudio=false;voice('stop').catch(()=>{});holdMouth=false;manualDisplay=false;reset();stage.dataset.speech='idle'}";
if(!html.includes(silenceMarker))throw Error('Speech silence marker missing');
html=html.replace(silenceMarker,"function silence(){seq++;source?.stop();source=null;meter=null;speechBuffer=null;speakingAudio=false;voice('stop').catch(()=>{});holdMouth=false;manualDisplay=false;reset();stage.dataset.speech='idle'}");
const playbackBufferMarker='node.buffer=audio;node.connect(meter).connect(gain).connect(ctx.destination);';
if(!html.includes(playbackBufferMarker))throw Error('Speech buffer marker missing');
html=html.replace(playbackBufferMarker,playbackBufferMarker+'speechBuffer=audio;speechStartedAt=ctx.currentTime;speechMouth=[.245,.012];');
const mouthCue=`function speechMouthCue(){
 if(!speechBuffer||!ctx)return speechMouth;
 const data=speechBuffer.getChannelData(0),rate=speechBuffer.sampleRate;
 const center=Math.min(data.length-1,Math.max(0,Math.floor((ctx.currentTime-speechStartedAt)*rate)));
 const half=Math.max(96,Math.floor(rate*.012)),from=Math.max(0,center-half),to=Math.min(data.length,center+half);
 let sum=0,crossings=0,previous=0,count=0;
 for(let i=from;i<to;i++){const value=data[i];sum+=value*value;if(i>from&&((value>=0)!==(previous>=0)))crossings++;previous=value;count++}
 const amp=Math.min(1,Math.sqrt(sum/Math.max(1,count))*7),hz=crossings*rate/(2*Math.max(1,count));
 const pose=amp<.025?'rest':hz>1800?'SZ':hz<500?(amp>.22?'O':'U'):(amp>.34?'AI':'E'),target=POSES[pose]||POSES.rest;
 const desiredOpen=target[1]*(.45+amp*.75),desiredWidth=target[0];
 speechMouth[0]+=((desiredWidth)-speechMouth[0])*.82;speechMouth[1]+=((desiredOpen)-speechMouth[1])*.82;
 stage.dataset.amplitude=amp.toFixed(3);stage.dataset.mouthClock=(ctx.currentTime-speechStartedAt).toFixed(3);
 return speechMouth;
}`;
const mouthRenderMarker='if(speakingAudio){const amp=level();simulated.setForm(visualForm,.245-.075*amp,.008+.113*amp)}else simulated.setForm(visualForm,mouth[0],rising&&running?.09:mouth[1]);';
if(!html.includes(mouthRenderMarker))throw Error('Mouth render marker missing');
html=html.replace(mouthRenderMarker,`if(speakingAudio){const cue=speechMouthCue();simulated.setForm(visualForm,cue[0],cue[1])}else simulated.setForm(visualForm,mouth[0],rising&&running?.09:mouth[1]);`);
html=html.replace('source=null;meter=null;','source=null;meter=null;speechBuffer=null;');
html=html.replace(audioStateMarker+'\nlet speechBuffer=null,speechStartedAt=0,speechMouth=[.245,.012];',audioStateMarker+'\nlet speechBuffer=null,speechStartedAt=0,speechMouth=[.245,.012];\n'+mouthCue);
// Live input remains available while Nova is speaking.  The existing
// `suppressed` gate also contains `nativeBusy`, which is correct for ordinary
// dictation but incorrectly blocks barge-in while a live answer is playing.
const suppressedMarker="const suppressed=()=>nativeBusy||speakingAudio||!!source||!!fxSource||stage.dataset.speech==='loading'||!!input.value.trim();";
if(!html.includes(suppressedMarker))throw Error('Live suppression marker missing');
html=html.replace(suppressedMarker, suppressedMarker+"\nconst liveCaptureBlocked=()=>!!fxSource||!!input.value.trim();\nconst speechOutputActive=()=>speakingAudio||!!source||stage.dataset.speech==='loading';");
// At 16 kHz, four consecutive quiet 1024-sample frames give 256 ms
// of endpoint evidence. No additional cooldown after speech or Escape.
function interruptSpeech(s,samples){
 if(!s.echoSafe||!source||!speakingAudio||fxSource||input.value.trim())return false;
 let energy=0;
 for(const sample of samples)energy+=sample*sample;
 if(Math.sqrt(energy/samples.length)<=Math.max(.035,s.floor*5))return false;
 (s.interrupt??=[]).push(Int16Array.from(samples,v=>Math.max(-1,Math.min(1,v))*32767));
 if(s.interrupt.length<4)return true;
 narrationSpeechQueue.length=0;
 silence();resetGate(s);
 s.frames=s.interrupt;s.interrupt=[];s.voiced=4;s.turn=turnRevision;
 voiceLabel('Talk · Off');return true;
}
async function hearLive(s,pcm){
 try{return await voice('whisper',pcm)}
 catch(error){
   if(liveSession!==s||s.turn!==turnRevision||liveCaptureBlocked())return '';
   if(!/busy|temporar|EAGAIN|unavailable/i.test(String(error)))throw error;
   return voice('whisper',pcm);
 }
}
for(const [from,to] of [
 ['if(s.quiet<13)return;', 'if(s.quiet<4)return;'],
 ['s.pending=false;s.resume=performance.now()+650','s.pending=false'],
 ['s.resume=now+520;resetGate(s)','resetGate(s)'],
 [' const now=performance.now();\n if(suppressed())',' if(suppressed())'],
 ['function acceptFrame(s,samples){',interruptSpeech+'\n'+hearLive+'\nfunction acceptFrame(s,samples){'],
 ['if(suppressed()){resetGate(s)', 'if(speechOutputActive()){interruptSpeech(s,samples);return;}\n s.interrupt=[];\n if(liveCaptureBlocked()){resetGate(s)'],
 ['if(liveSession!==s||s.turn!==turnRevision||suppressed())return;', 'if(liveSession!==s||s.turn!==turnRevision||liveCaptureBlocked())return;'],
 ['s.stream=media;', 's.stream=media;s.echoSafe=media.getAudioTracks()[0]?.getSettings?.()?.echoCancellation===true;'],
 ["const heard=String(await voice('whisper',pcm)).trim();","const heard=String(await hearLive(s,pcm)).trim();"],
 [' if(now<s.resume)return;\n',''],
 [';if(liveSession)liveSession.resume=performance.now()+700',''],
]){
 if(!html.includes(from))throw Error('Live audio timing marker missing: '+from);
 html=html.replace(from,to);
}
const eventMarker='window.powersNativeEvent=(event)=>{';
if(!html.includes(eventMarker))throw Error('Approved renderer event bridge marker not found.');
html=html.replace(eventMarker,bridge+'\n'+eventMarker);
html=html.replace(eventMarker,eventMarker+"\n")
const submitMarker=' transcript.startUser(value.text);syncTranscript();';
if(!html.includes(submitMarker))throw Error('Transcript submit marker not found.');
html=html.replace(submitMarker,submitMarker+"input.value='';input.style.height='';");
const transitionSubmitMarker="form.addEventListener('submit',event=>{\n event.preventDefault();";
if(!html.includes(transitionSubmitMarker))throw Error('Approved transition submit marker not found.');
html=html.replace(transitionSubmitMarker,transitionSubmitMarker+"\n void unlockTransitionAudio();");
const busySubmitMarker=" if(nativeBusy){stopCurrent();return;}\n const value=cleanMessage(input.value);if(!value.ok){feedback.textContent=value.error;return;}";
if(!html.includes(busySubmitMarker))throw Error('Approved submit gate marker not found.');
html=html.replace(busySubmitMarker," const value=cleanMessage(input.value);if(!value.ok){feedback.textContent=value.error;return;}\n const currentTask=/^(?:please\\s+)?(?:build|create|implement|fix|repair)\\s+/i.test(value.text);\n if(nativeBusy){if(currentTask){transcript.startUser(value.text);syncTranscript();input.value='';input.style.height='';buttonState();nativePost('chat',{text:value.text,lane:'task'});showStatus('Task queued behind the current work.');return;}transcript.startUser(value.text);syncTranscript();input.value='';input.style.height='';buttonState();nativePost('chat',{text:value.text,lane:'conversation'});return;}");
const nativeDispatchMarker="nativeBusy=true;received='';pendingText=value.text;input.value='';input.style.height='';\n  temporary('Connecting to Powers…');buttonState();nativePost('chat',{text:value.text});";
if(!html.includes(nativeDispatchMarker))throw Error('Approved native dispatch marker not found.');
html=html.replace(nativeDispatchMarker," if(currentTask){nativeBusy=true;received='';pendingText=value.text;input.value='';input.style.height='';temporary('Connecting to Powers…');buttonState();nativePost('chat',{text:value.text,lane:'task'});}else{input.value='';input.style.height='';buttonState();nativePost('chat',{text:value.text,lane:'conversation'});}");
const chatEventMarker="  case 'delta':";
if(!html.includes(chatEventMarker))throw Error('Approved event switch marker not found.');
html=html.replace(chatEventMarker,"  case 'chat-final':if(typeof event.text==='string'){transcript.push('powers',event.text);syncTranscript();speakReply(event.text);}break;\n"+chatEventMarker);
const buttonStateMarker="function buttonState(){send.disabled=!nativeBusy&&!input.value.trim();send.textContent=nativeBusy?'Stop':'Send';send.setAttribute('aria-label',nativeBusy?'Stop current Powers task':'Send message');}";
if(!html.includes(buttonStateMarker))throw Error('Approved button state marker not found.');
html=html.replace(buttonStateMarker,"function buttonState(){const hasDraft=!!input.value.trim();send.disabled=!nativeBusy&&!hasDraft;send.textContent=nativeBusy&&!hasDraft?'Stop':'Send';send.setAttribute('aria-label',nativeBusy&&!hasDraft?'Stop current Powers task':'Send message');}");
html=html.replace("send.addEventListener('click',event=>{if(nativeBusy){event.preventDefault();stopCurrent();}});","send.addEventListener('click',event=>{if(nativeBusy&&!input.value.trim()){event.preventDefault();stopCurrent();}});");
html=html.replace("if(event.key==='Enter'&&!event.shiftKey&&!event.isComposing){event.preventDefault();if(!nativeBusy)form.requestSubmit();}","if(event.key==='Enter'&&!event.shiftKey&&!event.isComposing){event.preventDefault();form.requestSubmit();}");
const transcriptContentMarker='const content=row.lastElementChild;if(content.textContent!==entry.text)content.textContent=entry.text;';
if(!html.includes(transcriptContentMarker))throw Error('Transcript content marker not found.');
html=html.replace(transcriptContentMarker,'const content=row.querySelector(\'p\');if(content.textContent!==entry.text)content.textContent=entry.text;');
const transitionMarker=' transition=retargetShape(transition,activeForm);';
if(!html.includes(transitionMarker))throw Error('Approved transition marker not found.');
html=html.replace(transitionMarker," const transitionFrom=transition.to;transition=retargetShape(transition,activeForm);if(transitionFrom!==activeForm)playTransitionSound(activeForm===6||transitionFrom===6?'dissolve':'transform');");
html=html.replace(" if(!event||typeof event.type!=='string')return;\n bodyActivity.on(event,performance.now());", " if(!event||typeof event.type!=='string')return;\n if(event.type==='narration'||event.type==='narration-update'){showNarration(event);return;}\n bodyActivity.on(event,performance.now());");
const scriptMatch=html.match(/<script>([\s\S]*)<\/script>/);if(!scriptMatch)throw Error('Approved renderer inline script not found.');
const hash=createHash('sha256').update(scriptMatch[1]).digest('base64');html=html.replace(/script-src 'sha256-[^']+'/,`script-src 'sha256-${hash}'`);
const slashStyleHash=createHash('sha256').update(slashPickerCss).digest('base64');
if(!/style-src[^;]*'sha256-[^']+'/.test(html))throw Error('Approved renderer style policy not found.');
html=html.replace(/style-src 'sha256-[^']+'/,match=>`${match} 'sha256-${slashStyleHash}'`);
await writeFile(outputPath,html);console.log(`Built ${outputPath} from approved renderer ${approved.digest} with ${marker}.`);
