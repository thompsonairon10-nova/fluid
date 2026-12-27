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
const bridge = String.raw`
// ${marker}: behavior bridge only. The approved 3D renderer and layout remain unchanged.
function copyMessageButton(row){
 const button=document.createElement('button');button.type='button';button.className='copy-message';button.setAttribute('aria-label','Copy message');button.title='Copy message';button.setAttribute('data-copy-message','');row.append(button);return button;
}
async function copyTranscriptMessage(button){
 const row=button.closest('article');const content=row?.querySelector('p');if(!content)return;const text=content.textContent||'';if(!text)return;
 try{
  if(navigator.clipboard?.writeText)await navigator.clipboard.writeText(text);
  else{const selection=window.getSelection();const range=document.createRange();range.selectNodeContents(content);selection.removeAllRanges();selection.addRange(range);document.execCommand('copy');selection.removeAllRanges();}
  button.dataset.copied='true';button.setAttribute('aria-label','Copied');button.title='Copied';clearTimeout(Number(button.dataset.copyTimer));button.dataset.copyTimer=String(setTimeout(()=>{button.dataset.copied='';button.setAttribute('aria-label','Copy message');button.title='Copy message';},1400));
 }catch{button.dataset.copyError='true';button.setAttribute('aria-label','Copy failed');button.title='Copy failed';setTimeout(()=>{button.dataset.copyError='';button.setAttribute('aria-label','Copy message');button.title='Copy message';},1400);}
}
rail.addEventListener('click',event=>{const button=event.target.closest?.('[data-copy-message]');if(button)void copyTranscriptMessage(button);});
const transcriptCopyStyle=document.createElement('style');transcriptCopyStyle.textContent='.transcript article .copy-message{display:inline-grid;place-items:center;width:22px;height:22px;margin:3px 0 0 6px;padding:0;border:0;border-radius:5px;background:transparent;color:#89969c;vertical-align:top;cursor:pointer;opacity:.72;transition:color .16s ease,background .16s ease,opacity .16s ease}.transcript article .copy-message:hover,.transcript article .copy-message:focus-visible{color:#dbe9eb;background:#1b2528;opacity:1}.transcript article .copy-message:focus-visible{outline:1px solid #90e3dc;outline-offset:1px}.transcript article .copy-message:before{content:"";width:10px;height:11px;border:1.5px solid currentColor;border-radius:2px;box-shadow:3px -3px 0 -1.5px #000,3px -3px 0 0 currentColor}.transcript article .copy-message[data-copied="true"]{color:#90e3dc}.transcript article .copy-message[data-copied="true"]:before{width:11px;height:6px;border-width:0 0 1.5px 1.5px;border-radius:0;transform:rotate(-45deg) translateY(-1px);box-shadow:none}.transcript article .copy-message[data-copy-error="true"]{color:#f0a5a5}';document.head.append(transcriptCopyStyle);
const transcriptSyncOriginal=syncTranscript;
syncTranscript=function(){transcriptSyncOriginal();for(const entry of transcript.items){if(entry.role!=='user'&&entry.role!=='powers')continue;const row=rows.get(entry.id);if(row&&!row.querySelector('[data-copy-message]'))copyMessageButton(row);}};
const narrationSpeechQueue=[];let narrationSpeechDraining=false;
function narrationPlainText(value){return String(value??'').normalize('NFKC').replace(/\`\`\`[\s\S]*?\`\`\`/g,' ').replace(/\`([^\`]*)\`/g,'$1').replace(/https?:\/\/\S+/gi,' web link ').replace(/[\u0000-\u001f\u007f]/g,' ').replace(/[^\p{L}\p{N}\s.,!?']/gu,' ').replace(/\s+/g,' ').trim().slice(0,900)}
async function drainNarrationSpeech(){if(narrationSpeechDraining)return;narrationSpeechDraining=true;try{while(narrationSpeechQueue.length&&!muted){await speakReply(narrationSpeechQueue.shift())}}finally{narrationSpeechDraining=false}}
function speakNarration(text){const clean=narrationPlainText(text);if(clean&&!muted){narrationSpeechQueue.push(clean);void drainNarrationSpeech()}}
function showNarration(event){
 const status=narrationPlainText(event.status||'running');const doing=narrationPlainText(event.doing);const why=narrationPlainText(event.why);const using=narrationPlainText(event.using);const progress=narrationPlainText(event.progress);const result=narrationPlainText(event.result);const error=narrationPlainText(event.error);const next=narrationPlainText(event.next);
 const visible=[];if(doing)visible.push('Now '+doing);if(why)visible.push('Why '+why);if(using)visible.push('Using '+using);if(progress)visible.push('Progress '+progress);if(result)visible.push('Result '+result);if(error)visible.push('Error '+error);if(next)visible.push('Next '+next);if(visible.length)showStatus(visible.join('. ')+'.');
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
const transcriptContentMarker='const content=row.lastElementChild;if(content.textContent!==entry.text)content.textContent=entry.text;';
if(!html.includes(transcriptContentMarker))throw Error('Transcript content marker not found.');
html=html.replace(transcriptContentMarker,'const content=row.querySelector(\'p\');if(content.textContent!==entry.text)content.textContent=entry.text;');
html=html.replace(" if(!event||typeof event.type!=='string')return;\n bodyActivity.on(event,performance.now());", " if(!event||typeof event.type!=='string')return;\n if(event.type==='narration'||event.type==='narration-update'){showNarration(event);return;}\n bodyActivity.on(event,performance.now());");
const scriptMatch=html.match(/<script>([\s\S]*)<\/script>/);if(!scriptMatch)throw Error('Approved renderer inline script not found.');
const hash=createHash('sha256').update(scriptMatch[1]).digest('base64');html=html.replace(/script-src 'sha256-[^']+'/,`script-src 'sha256-${hash}'`);
await writeFile(outputPath,html);console.log(`Built ${outputPath} from approved renderer ${approved.digest} with ${marker}.`);
