import {readFileSync} from 'node:fs';
import {Script,runInNewContext} from 'node:vm';
import test from 'node:test';
import assert from 'node:assert/strict';
const html=readFileSync(process.env.NOVA_TEST_HTML||new URL('../build/web/index.html',import.meta.url),'utf8');
new Script(html.split('<script>')[1].split('</script>')[0]);
function gate(echoSafe){
 const s={echoSafe,floor:.002};
 const c={s,liveSession:s,source:true,speakingAudio:true,nativeBusy:false,fxSource:null,input:{value:''},
   turnRevision:1,narrationSpeechQueue:[],voiceLabel(){},liveButton:{},suppressed:()=>c.source,
   liveCaptureBlocked:()=>false,speechOutputActive:()=>c.source,
   silence(){c.source=false},processUtterance(_,pcm){c.pcm=pcm}};
 runInNewContext(html.slice(html.indexOf('function resetGate('),html.indexOf('async function processUtterance('))+
 html.slice(html.indexOf('function interruptSpeech('),html.indexOf('function attachAudio('))+';resetGate(s)',c);
 c.frame=v=>c.acceptFrame(s,new Float32Array(1024).fill(v));
 return c;
}
test('echo-safe speech interrupts, retaining onset and ending after four quiet frames',()=>{
 const c=gate(true);
 for(const v of [.1,.08,.09,.1])c.frame(v);
 assert.equal(c.source,false);
 for(let i=0;i<3;i++)c.frame(0);
 assert.equal(c.pcm,undefined);
 c.frame(0);
 assert.equal(c.pcm.length,8192);
 assert.equal(c.pcm[0],Math.trunc(.1*32767));
});
test('barge-in still interrupts while the Powers task is busy',()=>{
 const c=gate(true);
 c.nativeBusy=true;
 for(const v of [.1,.08,.09,.1])c.frame(v);
 assert.equal(c.source,false);
});
test('unconfirmed echo cancellation keeps playback protected',()=>{
 const c=gate(false);
 for(let i=0;i<10;i++)c.frame(.1);
 assert.equal(c.source,true);
 assert.equal(c.s.frames.length,0);
});
test('one transient transcription retry, no replay after session change',async()=>{
 const c=gate(true);
 c.source=false;
 c.s.turn=c.turnRevision;
 let attempts=0;
 c.voice=async()=>{if(++attempts!==2)throw Error('EAGAIN');return 'hello'};
 assert.equal(await c.hearLive(c.s,[]),'hello');
 c.liveSession=null;
 assert.equal(await c.hearLive(c.s,[]),'');
 assert.equal(attempts,3);
});
for(const text of [
 'The forecast for tomorrow is sunny with a few scattered clouds in the afternoon.',
 'The build is complete. '+'All checks passed. '.repeat(16).trim(),
])test('speech starts without animation and buffers clips in order for '+text.length+' characters',async()=>{
 const calls=[],played=[];
 const link={connect(){return link},disconnect(){},gain:{}};
 const c={muted:false,liveSession:{},silence(){},fxGain:null,seq:1,audioContext:async()=>{},
   localStorage:{getItem:()=>null},
   setTimeout,clearTimeout,stage:{dataset:{bodyPhase:'rising'}},meshCanvas:{dataset:{shape:'2',morphProgress:0}},
   speaker:{},startupHome:{choose(){}},reset(){},showStatus:assert.fail,
   voice:async(_,part)=>{calls.push(part?.text??part);return [calls.length]},
   ctx:{decodeAudioData:async b=>new Uint8Array(b)[0],createAnalyser:()=>link,createGain:()=>link,
     createBufferSource:()=>({...link,playbackRate:{value:1},start(){played.push(this.buffer);setImmediate(()=>this.onended())}})}};
 runInNewContext(html.slice(html.indexOf('async function speakReply('),html.indexOf('speaker.onclick=')),c);
 const done=c.speakReply(text);
 await Promise.resolve();
 assert.equal(!!c.holdMouth,false);
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal(played.length,1,'audio must start even if the animation never reaches its target');
 assert.ok(calls[0].length<=42);
 assert.equal(calls.length,2);
 await done;
 assert.equal(calls.map(x=>x.trim()).join(' '),text);
 assert.deepEqual(played,calls.map((_,i)=>i+1));
});
