import {ipcMain,systemPreferences,dialog} from 'electron';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {homedir,tmpdir} from 'node:os';
import {join} from 'node:path';
import {open,mkdtemp,writeFile,unlink,rmdir,readFile,stat} from 'node:fs/promises';
import {mkdir,rename,chmod} from 'node:fs/promises';
import {constants} from 'node:fs';
import {randomUUID} from 'node:crypto';
import {safeText} from './receipts.mjs';
const FISH_DEFAULT_VOICE='6aa4629e2506d4a857';
const FISH_DEFAULT_MODEL='s3-pro-free';
async function saveFishSetting(name,value){
 const dir=join(homedir(),'.nova-cli'),path=join(dir,'.env.local');await mkdir(dir,{recursive:true,mode:0o700});let lines=[];
 try{const info=await stat(path);if(info.uid!==process.getuid()||(info.mode&0o077)!==0)throw Error('Fish Audio private settings must be owned by this user and have mode 0600.');lines=(await readFile(path,'utf8')).split(/\r?\n/)}catch(error){if(error?.code!=='ENOENT'){if(error?.message==='Fish Audio private settings must be owned by this user and have mode 0600.')throw error;throw Error('Fish Audio private settings could not be read.')}}
 lines=lines.filter(line=>!new RegExp(`^\\s*(?:export\\s+)?${name}\\s*=`).test(line));if(value)lines.push(`${name}=${value}`);const temp=join(dir,`.env.local.${randomUUID()}.tmp`);await writeFile(temp,lines.filter(Boolean).join('\n')+'\n',{mode:0o600,flag:'wx'});await chmod(temp,0o600);await rename(temp,path);return {configured:name==='FISH_AUDIO_API_KEY'&&!!value};
}
const saveFishKey=key=>saveFishSetting('FISH_AUDIO_API_KEY',key);
async function fishConfig(){
 const values={...process.env};
 for(const path of [join(process.cwd(),'.env.local'),join(homedir(),'.nova-cli','.env.local')]){
  try{const info=await stat(path);if(info.uid!==process.getuid()||(info.mode&0o077)!==0)throw Error('Fish Audio private settings must be owned by this user and have mode 0600.');const raw=await readFile(path,'utf8');for(const line of raw.split(/\r?\n/)){const match=line.match(/^\s*(?:export\s+)?([A-Z][A-Z0-9_]*)\s*=\s*(.*)\s*$/);if(!match)continue;let value=match[2].trim();if((value.startsWith('"')&&value.endsWith('"'))||(value.startsWith("'")&&value.endsWith("'")))value=value.slice(1,-1);if(!Object.hasOwn(values,match[1]))values[match[1]]=value}}
  catch(error){if(error?.code==='ENOENT')continue;if(error?.message==='Fish Audio private settings must be owned by this user and have mode 0600.')throw error;throw Error('Fish Audio private settings could not be read.')}
 }
 return {key:values.FISH_AUDIO_API_KEY||'',voice:values.FISH_AUDIO_VOICE_ID||FISH_DEFAULT_VOICE,model:values.FISH_AUDIO_MODEL||FISH_DEFAULT_MODEL};
}
const exec=promisify(execFile);
async function local(){
 const {stdout}=await exec('/bin/ps',['-axww','-o','pid=,command='],{timeout:5000,maxBuffer:8388608});
 const pids=stdout.split('\n').filter(line=>/\/local-voice-loop\.py(?:\s|$)/.test(line)&&/python/i.test(line)).map(line=>Number.parseInt(line.trim(),10)).filter(Number.isSafeInteger);
 return {running:pids.length>0,pids}
}
export async function transcribe(pcm){
 if(!(pcm instanceof Int16Array)||pcm.length>16000*31||pcm.length<1600)throw Error('Invalid voice duration');
 const b=Buffer.alloc(44+pcm.byteLength);b.write('RIFF');b.writeUInt32LE(b.length-8,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(16000,24);b.writeUInt32LE(32000,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(pcm.byteLength,40);Buffer.from(pcm.buffer,pcm.byteOffset,pcm.byteLength).copy(b,44);
 const dir=await mkdtemp(join(tmpdir(),'powers-talk-')),path=join(dir,'turn.wav'),root=join(homedir(),'whisper.cpp');
 try{await writeFile(path,b,{mode:0o600});const o=await exec(join(root,'build/bin/whisper-cli'),['-ng','-m',join(root,'models/ggml-base.en.bin'),'-f',path,'-np','-nt','-l','en'],{timeout:90000});return o.stdout.trim().slice(0,4000)}
 finally{await unlink(path).catch(()=>{});await rmdir(dir).catch(()=>{})}
}
export function voice(win,url,send){
 const wc=win.webContents;
 let until=0,mirror=null,processing=false,tts=null;
 const valid=w=>w===wc&&!wc.isDestroyed()&&wc.getURL()===url;
 wc.session.setPermissionCheckHandler((w,p,o,d)=>valid(w)&&p==='media'&&d.mediaType==='audio'&&Date.now()<until);
 wc.session.setPermissionRequestHandler((w,p,answer,d)=>answer(valid(w)&&p==='media'&&Date.now()<until&&d.mediaTypes?.length===1&&d.mediaTypes[0]==='audio'));
 ipcMain.handle('powers:voice',async(e,k,arg)=>{
 if(!valid(e.sender)||e.senderFrame!==wc.mainFrame)throw Error('Invalid voice source');
 if(k==='fish-status'){const config=await fishConfig();return {configured:!!config.key,voiceConfigured:!!config.voice,model:config.model}}
 if(k==='fish-configure'){
  const script='set entry to display dialog "Enter your Fish Audio API key. It stays on this Mac." default answer "" with hidden answer buttons {"Cancel", "Save"} default button "Save" cancel button "Cancel"\nreturn text returned of entry';
  let key='';try{const result=await exec('/usr/bin/osascript',['-e',script],{timeout:120000,maxBuffer:4096});key=String(result.stdout||'').trim()}catch{throw Error('Fish Audio key entry was cancelled or unavailable.')}
  if(!/^[A-Za-z0-9._-]{20,1024}$/.test(key))throw Error('That does not look like a valid Fish Audio key.');await saveFishKey(key);return {configured:true};
 }
 if(k==='fish-set-voice'){
  const script='set entry to display dialog "Enter the Fish Audio voice ID. It stays on this Mac." default answer "" with hidden answer buttons {"Cancel", "Save"} default button "Save" cancel button "Cancel"\nreturn text returned of entry';
  let voiceId='';try{const result=await exec('/usr/bin/osascript',['-e',script],{timeout:120000,maxBuffer:4096});voiceId=String(result.stdout||'').trim()}catch{throw Error('Fish voice ID entry was cancelled or unavailable.')}
  if(!/^[A-Za-z0-9_-]{16,128}$/.test(voiceId))throw Error('That does not look like a valid Fish Audio voice ID.');await saveFishSetting('FISH_AUDIO_VOICE_ID',voiceId);return {voiceConfigured:true};
 }
 if(k==='fish-clear'){await saveFishKey('');return {configured:false}}
 if(k==='fish-say'){
  if(!arg||typeof arg.text!=='string'||arg.text.trim().length===0||arg.text.length>1500)throw Error('Fish speech text must be 1–1500 characters.');
  const speed=Number(arg.speed??1.1);if(!Number.isFinite(speed)||speed<.5||speed>2)throw Error('Fish speech speed must be between 0.5× and 2×.');
  const config=await fishConfig();if(!config.key)throw Error('Fish Audio is not configured. Add FISH_AUDIO_API_KEY to a private .env.local file.');
  tts?.abort();tts=new AbortController();const request=tts,freeModel=config.model.endsWith('-free'),serviceSpeed=freeModel?1:speed;
  let response;
  try{response=await fetch('https://api.fish.audio/v1/tts',{method:'POST',redirect:'error',signal:AbortSignal.any([request.signal,AbortSignal.timeout(1600)]),headers:{Authorization:`Bearer ${config.key}`,'Content-Type':'application/json',model:config.model},body:JSON.stringify({text:arg.text,reference_id:config.voice,format:'mp3',mp3_bitrate:128,latency:'low',normalize:true,prosody:{speed:serviceSpeed}})})}
  catch(error){
   if(request.signal.aborted)throw Error('Speech cancelled.');
   if(error?.name!=='TimeoutError'&&error?.name!=='TypeError')throw Error('Fish Audio request failed.');
   const local=await fetch('http://127.0.0.1:17788/speak',{method:'POST',redirect:'error',headers:{'X-Voice':'af_heart'},body:safeText(arg.text,1500),signal:AbortSignal.any([request.signal,AbortSignal.timeout(15000)])});
   if(!local.ok)throw Error('Fish Audio timed out and Nova local voice is unavailable.');const chunks=[];let bytes=0;for await(const chunk of local.body){bytes+=chunk.length;if(bytes>12000000){request.abort();throw Error('Local voice returned too much audio.')}chunks.push(chunk)}const audio=Buffer.concat(chunks);if(audio.toString('ascii',0,4)!=='RIFF'||audio.toString('ascii',8,12)!=='WAVE')throw Error('Invalid local speech audio.');return {audio:new Uint8Array(audio),playbackRate:speed,source:'local'};
  }
  if(!response.ok){const status=response.status;await response.body?.cancel().catch(()=>{});if(status===401)throw Error('Fish Audio rejected the saved API key (401).');if(status===402)throw Error('Fish Audio account is out of credit (402).');throw Error(`Fish Audio request failed (${status}).`)}
  const chunks=[];let bytes=0;for await(const chunk of response.body){bytes+=chunk.length;if(bytes>12000000){tts?.abort();throw Error('Fish Audio returned more than 12 MB of audio.')}chunks.push(chunk)}
  if(!bytes)throw Error('Fish Audio returned an empty audio response.');return {audio:new Uint8Array(Buffer.concat(chunks)),playbackRate:freeModel?speed:1,source:'fish'};
 }
 if(k==='stop'){tts?.abort();until=0;return}
 if(k==='choose'){
 const choice=await dialog.showMessageBox(win,{type:'question',title:'Voice input',message:'Another local listener is using the microphone.',detail:'Live captions show future turns from that listener. To use the desktop microphone, close the separate listener first.',buttons:['Cancel','Live captions'],defaultId:0,cancelId:0});
 return choice.response;
 }
 if(k==='listener')return (await local()).running;
 if(k==='mic'){
 if((await local()).running)return false;
 if(!await systemPreferences.askForMediaAccess('microphone'))throw Error('Microphone access denied');
 if((await local()).running)return false;until=Date.now()+5000;return true}
 if(k==='whisper'&&!processing){processing=true;try{return await transcribe(arg)}finally{processing=false}}
 if(k==='mirror'){
 const old=mirror;mirror=null;await old?.f.close();
 if(!arg)return false;
 const j=await local();if(!j.running)throw Error('No existing listener');
 for(const pid of j.pids.filter(Number.isSafeInteger)){
 const out=await exec('/usr/sbin/lsof',['-a','-p',String(pid),'-d','1','-Fn']);
 const path=out.stdout.split('\n').find(l=>/^n\/(?:private\/)?tmp\/nova-local-live-[\dT-]+\.log$/.test(l))?.slice(1);
 if(!path)continue;
 const f=await open(path,constants.O_RDONLY|constants.O_NOFOLLOW),st=await f.stat();
 if(!st.isFile()||st.uid!==process.getuid()){await f.close();continue}
 mirror={f,pid,pos:st.size,rest:Buffer.alloc(0)};return true}
 throw Error('No readable voice events')}
 if(k==='say'&&typeof arg==='string'&&arg.trim()&&arg.length<=500){
 tts?.abort();tts=new AbortController();
 const r=await fetch('http://127.0.0.1:17788/speak',{method:'POST',headers:{'X-Voice':'af_heart'},body:safeText(arg,500),redirect:'error',signal:AbortSignal.any([tts.signal,AbortSignal.timeout(120000)])});
 if(!r.ok)throw Error('Kokoro unavailable');
 const chunks=[];let n=0;for await(const b of r.body){if((n+=b.length)>12000000)throw Error('Too large');chunks.push(b)}
 const audio=Buffer.concat(chunks);if(audio.toString('ascii',0,4)!=='RIFF'||audio.toString('ascii',8,12)!=='WAVE')throw Error('Invalid speech');
 return new Uint8Array(audio)}
 });
 let reading=false;
 const timer=setInterval(async()=>{
 const m=mirror;if(!m||reading)return;reading=true;
 try{process.kill(m.pid,0);const buf=Buffer.alloc(16384),{bytesRead:n}=await m.f.read(buf,0,buf.length,m.pos);if(!n||mirror!==m)return;m.pos+=n;
 const all=Buffer.concat([m.rest,buf.subarray(0,n)]),end=all.lastIndexOf(10);m.rest=all.subarray(end+1).slice(-16384);
 for(const line of all.subarray(0,end+1).toString().split('\n')){
 const hit=line.match(/^\[\d\d:\d\d:\d\d\] (👤|🤖) (.+)$/u);if(hit)send({type:'live-line',who:hit[1]==='👤'?'user':'powers',text:safeText(hit[2])})}
 }catch{if(mirror===m){mirror=null;await m.f.close().catch(()=>{});send({type:'live-end'})}}finally{reading=false}
 },280);
 win.on('closed',()=>{clearInterval(timer);tts?.abort();mirror?.f.close();ipcMain.removeHandler('powers:voice')});
}
