const speaker=$('speaker'),mic=$('mic'),test=$('voiceTest'),voice=native.voice;
let muted=false,ctx,source,meter,buf,seq=0,speakingAudio=false,mirror=false,recorder=null,stream=null;
const speechQueue=[];let drainingSpeech=false;
function audioContext(){ctx??=new AudioContext();return ctx.resume()}
function silence(){speechQueue.length=0;seq++;source?.stop();source=null;meter=null;speakingAudio=false;voice('stop').catch(()=>{});holdMouth=false;manualDisplay=false;reset();stage.dataset.speech='idle'}
function level(){if(!meter)return 0;meter.getFloatTimeDomainData(buf);let sum=0;for(const v of buf)sum+=v*v;const amp=Math.min(1,Math.sqrt(sum/buf.length)*6);stage.dataset.amplitude=amp.toFixed(3);return amp}
function speechText(value){
 return String(value??'').normalize('NFKC').replace(/```[\s\S]*?```/g,' ').replace(/`([^`]*)`/g,'$1').replace(/\[([^\]]+)\]\([^)]+\)/g,'$1').replace(/https?:\/\/\S+/gi,' web link ').replace(/([a-z0-9])([A-Z])/g,'$1 $2').replace(/[_/\\|{}\[\]<>~=+*^%$#@;:]+/g,' ').replace(/[^\p{L}\p{N}\s.,!?']/gu,' ').replace(/\s+/g,' ').trim().slice(0,1200)
}
async function playSpeech(text){
 if(muted||!text)return;
 const id=++seq;
 try{
 await audioContext();if(id!==seq)return;
 const parts=text.match(/[\s\S]{1,360}(?:\s|$)|[\s\S]{1,360}/g);
 stage.dataset.speech='loading';speaker.textContent='…';
 for(const part of parts){
 if(id!==seq)return;
 const raw=await voice('say',part),audio=await ctx.decodeAudioData(new Uint8Array(raw).buffer);if(id!==seq)return;
 speakingAudio=true;manualDisplay=true;holdMouth=true;homeMode=startupHome.choose('fluid');
 for(let i=0;i<100&&id===seq&&(stage.dataset.bodyPhase!=='centered'||meshCanvas.dataset.shape!=='18'||Number(meshCanvas.dataset.morphProgress)<.94);i++)await new Promise(r=>setTimeout(r,40));
 if(id!==seq)return;
 const node=source=ctx.createBufferSource(),gain=ctx.createGain();gain.gain.value=.63;
 meter=ctx.createAnalyser();meter.fftSize=1024;buf=new Float32Array(1024);node.buffer=audio;node.connect(meter).connect(gain).connect(ctx.destination);
 stage.dataset.speech='playing';speaker.textContent='Mute';
 await new Promise(resolve=>{node.onended=resolve;node.start()});node.disconnect();gain.disconnect();if(id!==seq)return;source=null;meter=null;
 }
 stage.dataset.speech='ended';
 }catch{if(id===seq){stage.dataset.speech='failed';showStatus('Local Heart audio unavailable. Tap Test to retry.')}}
 finally{if(id===seq){speaker.textContent='Mute';speakingAudio=false;holdMouth=false;manualDisplay=false;reset()}}
}
async function drainSpeech(){
 if(drainingSpeech)return;drainingSpeech=true;
 try{while(speechQueue.length&&!muted)await playSpeech(speechQueue.shift())}
 finally{drainingSpeech=false;if(speechQueue.length&&!muted)void drainSpeech()}
}
function speakReply(text){
 const clean=speechText(text);if(muted||!clean)return;
 speechQueue.push(clean);void drainSpeech();
}
const skillTools=new Set(['list_skills','load_skill','absorb_skill','harvest_session_skill','search_skills','skill_factory','skill_registry','compose_skill','evolve_skill','harvest_to_skill']);
function readableName(value){return speechText(String(value??'').replace(/[_-]+/g,' '))||'tool'}
function narrateWorkStart(tool,detail=''){
 const name=readableName(tool),what=speechText(detail);
 const skill=skillTools.has(String(tool))?name:'the '+name+' capability';
 const action=what?` to ${what}`:'';
 speakReply(`I’ll ${skillTools.has(String(tool))?'load and use':'use'} ${skill}${action}. I’ll explain each step as I go, then verify the result.`);
}
function narrateWorkResult(tool,ok,status=''){
 const name=readableName(tool),result=speechText(status);
 speakReply(`The ${name} step ${ok===false?'finished with an error':'finished'}${result?`, ${result}`:''}.`);
}
speaker.onclick=()=>{muted=!muted;if(muted)silence();else audioContext();speaker.textContent=muted?'Unmute':'Mute';speaker.setAttribute('aria-pressed',String(muted))};
test.onclick=()=>{if(muted)speaker.click();speakReply('Hi, this is a local voice check.')};
async function checkMic(){
 if(recorder||mirror)return;
 try{const live=await voice('listener');mic.textContent=live?'Live ▾':'Mic';mic.title=live?'Choose Powers mic or captions from the existing separate voice session.':'Record one message with local Whisper, then review and send.'}
 catch{mic.textContent='Mic ?'}
}
mic.onclick=async()=>{
 if(recorder){recorder.stop();return}
 mic.disabled=true;
 try{
 if(mirror||await voice('listener')){
 if(!mirror){const choice=await voice('choose');if(!choice)return;if(choice===2){showStatus('Powers mic ready. Click Mic, speak, then Finish. Review your message before sending.');return}}
 mirror=await voice('mirror',!mirror);mic.textContent=mirror?'Unlink':'Live';
 showStatus(mirror?'Showing new local voice turns. The existing listener controls its own playback and session.':'Voice captions off. The existing listener is unchanged.');return}
 silence();if(!await voice('mic'))return;
 stream=await navigator.mediaDevices.getUserMedia({audio:true,video:false});
 const rec=recorder=new MediaRecorder(stream),chunks=[];mic.textContent='Finish';
 rec.ondataavailable=e=>chunks.push(e.data);
 const timer=setTimeout(()=>{if(rec.state==='recording')rec.stop()},30000);
 rec.onstop=async()=>{clearTimeout(timer);stream.getTracks().forEach(t=>t.stop());recorder=null;mic.disabled=true;mic.textContent='…';
 try{await audioContext();const decoded=await ctx.decodeAudioData(await new Blob(chunks).arrayBuffer()),offline=new OfflineAudioContext(1,Math.ceil(decoded.duration*16000),16000),src=offline.createBufferSource();src.buffer=decoded;src.connect(offline.destination);src.start();
 const pcm=Int16Array.from((await offline.startRendering()).getChannelData(0),v=>Math.max(-1,Math.min(1,v))*32767);
 const result=await voice('whisper',pcm);if(result){input.value=(input.value+' '+result).trim().slice(0,4000);input.dispatchEvent(new Event('input'));input.focus()}else showStatus('No speech recognized.')}
 catch{showStatus('Could not transcribe locally.')}finally{mic.disabled=false;checkMic()}};
 rec.start();
 }catch{stream?.getTracks().forEach(t=>t.stop());recorder=null;showStatus('Voice input unavailable. For dictation, allow microphone access in macOS.')}
 finally{mic.disabled=false;checkMic()}
};
checkMic();setInterval(checkMic,12000);
form.addEventListener('submit',event=>{if(recorder){event.preventDefault();event.stopImmediatePropagation();recorder.stop();return}if(!muted)audioContext();if(speakingAudio||source||stage.dataset.speech==='loading')silence()},true);

