const liveButton=$('handsFree');
let liveSession=null,liveGeneration=0;
const suppressed=()=>nativeBusy||speakingAudio||!!source||!!fxSource||stage.dataset.speech==='loading'||!!input.value.trim();
function voiceLabel(label){liveButton.textContent=label;stage.dataset.loop=label;liveButton.setAttribute('aria-pressed',String(!!liveSession))}
function endLoop(reason=''){
 ++liveGeneration;const old=liveSession;liveSession=null;
 if(old){clearInterval(old.timer);if(old.node){old.node.onaudioprocess=null;old.node.disconnect()}old.src?.disconnect();old.stream?.getTracks().forEach(t=>t.stop());old.audio?.close().catch(()=>{});old.frames=[]}
 voiceLabel('Live');mic.disabled=false;liveButton.disabled=false;
 if(reason)showStatus(reason)
}
function resetGate(s){s.frames=[];s.pre=[];s.quiet=s.voiced=s.leading=0}
async function processUtterance(s,pcm){
 s.pending=true;voiceLabel('ASR · Off');
 try{
 const heard=String(await voice('whisper',pcm)).trim();
 if(liveSession!==s||s.turn!==turnRevision||suppressed())return;
 if(!heard||/^(?:\[.*\]|\(.*\)|[.?!\s]+|thanks? for watching[.!]?|thank you for watching[.!]?)$/i.test(heard))return;
 if(/^(?:nova[, ]+)?(?:stop listening|turn off live|end live)[.?!]?$/i.test(heard)){endLoop('Live voice off.');return}
 input.value=heard;input.dispatchEvent(new Event('input'));form.requestSubmit()
 }catch{if(liveSession===s)endLoop('Local transcription failed. Check Whisper and try Live again.')}
 finally{s.pending=false;s.resume=performance.now()+650}
}
let turnRevision=0;
form.addEventListener('submit',()=>{turnRevision++},true);
function acceptFrame(s,samples){
 if(s!==liveSession||s.pending)return;
 const now=performance.now();
 if(suppressed()){s.resume=now+520;resetGate(s);if(liveButton.textContent!=='Live · Off')voiceLabel('Live · Off');return}
 if(now<s.resume)return;
 let sum=0;for(const v of samples)sum+=v*v;
 const rms=Math.sqrt(sum/samples.length),hot=rms>Math.max(.009,Math.min(.085,s.floor*3.2));
 const chunk=Int16Array.from(samples,v=>Math.max(-1,Math.min(1,v))*32767);
 if(!s.frames.length){
 if(!hot)s.floor=s.floor*.96+.04*rms;
 s.pre.push(chunk);if(s.pre.length>5)s.pre.shift();
 s.leading=hot?s.leading+1:0;
 if(s.leading<2){if(liveButton.textContent!=='Live · Off')voiceLabel('Live · Off');return}
 s.frames=s.pre;s.pre=[];s.voiced=2;s.turn=turnRevision;voiceLabel('Talk · Off');return
 }
 s.frames.push(chunk);s.quiet=hot?0:s.quiet+1;if(hot)s.voiced++;
 if(s.frames.length>=450){endLoop('Voice turn too long. Nothing sent. Tap Live to restart.');return}
 if(s.quiet<13)return;
 if(s.voiced>=4){
 const pcm=new Int16Array(s.frames.length*1024);s.frames.forEach((f,i)=>pcm.set(f,1024*i));void processUtterance(s,pcm)
 }
 resetGate(s)
}
function attachAudio(s,src){
 s.src=src;s.node=s.audio.createScriptProcessor(1024,1,1);s.node.onaudioprocess=e=>acceptFrame(s,e.inputBuffer.getChannelData(0));
 src.connect(s.node);s.node.connect(s.audio.destination);voiceLabel('Live · Off')
}
async function beginLoop(){
 if(liveSession){endLoop('Live voice off.');silence();return}
 if(recorder||mirror||nativeBusy||input.value.trim()){showStatus('Finish your current message before starting Live.');return}
 const generation=++liveGeneration;mic.disabled=true;liveButton.disabled=true;
 const s=liveSession={floor:.002,pending:false,resume:0};resetGate(s);
 try{
 await audioContext();
 if(!await voice('mic'))throw Error('busy');
 if(generation!==liveGeneration)return;
 const media=await navigator.mediaDevices.getUserMedia({audio:{channelCount:1,echoCancellation:true,noiseSuppression:true,autoGainControl:true},video:false});
 if(generation!==liveGeneration){media.getTracks().forEach(t=>t.stop());return}
 s.stream=media;s.audio=new AudioContext({sampleRate:16000});await s.audio.resume();
 if(generation!==liveGeneration)return;
 if(s.audio.sampleRate!==16000)throw Error('rate');
 media.getAudioTracks()[0].onended=()=>{if(liveSession===s)endLoop('Microphone disconnected.')};
 attachAudio(s,s.audio.createMediaStreamSource(media));
 s.timer=setInterval(async()=>{try{if(await voice('listener')&&liveSession===s)endLoop('Another listener started. Live has stopped.')}catch{if(liveSession===s)endLoop('Could not verify microphone ownership.')}},3000);
 showStatus('Live on. Pause to send. Escape interrupts speech. Click Off to stop listening.')
 }catch(e){if(liveSession===s)endLoop(e.message==='busy'?'Another listener is active. Live is off.':'Live off. Check microphone access for Powers Liquid in macOS Privacy & Security.')}
 finally{if(generation===liveGeneration)liveButton.disabled=false}
}
liveButton.onclick=beginLoop;
window.addEventListener('pagehide',()=>endLoop());
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&!e.repeat&&(speakingAudio||source||stage.dataset.speech==='loading')){e.stopImmediatePropagation();silence();if(liveSession)liveSession.resume=performance.now()+700}
},true);

