import {spawn} from 'node:child_process';
import {promisify} from 'node:util';
import {execFile} from 'node:child_process';
import {readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {randomUUID} from 'node:crypto';
import {createInterface} from 'node:readline';

const exec=promisify(execFile);
const VBOX='/Applications/VirtualBox.app/Contents/MacOS/VBoxManage';
const VM_NAME='Nova Isolated macOS';
const INPUT_HELPER=fileURLToPath(new URL('./virtualbox-vm-input.py',import.meta.url));

export class VirtualBoxDesktop {
 constructor(){this.worker=null;this.pending=new Map();this.sequence=0;this.takenOver=false;this.pointer={x:.5,y:.5};this.width=1024;this.height=768;this.chain=Promise.resolve();}
 async isRunning(){
  try{const {stdout}=await exec(VBOX,['showvminfo',VM_NAME,'--machinereadable'],{env:{...process.env,LC_ALL:'C'},timeout:3000,maxBuffer:65536});return /(?:^|\n)VMState="running"(?:\n|$)/.test(stdout)}catch{return false}
 }
 async captureFrame(){
  const path=join(tmpdir(),`nova-vm-frame-${randomUUID()}.png`);
  try{
   await exec(VBOX,['controlvm',VM_NAME,'screenshotpng',path],{env:{...process.env,LC_ALL:'C'},timeout:5000,maxBuffer:65536});
   const data=await readFile(path);
   if(data.length<24||data.readUInt32BE(0)!==0x89504e47||data.length>32*1024*1024)return null;
   this.width=Math.max(1,Math.min(8192,data.readUInt32BE(16)));this.height=Math.max(1,Math.min(8192,data.readUInt32BE(20)));
   return {type:'browser-frame',data:`data:image/png;base64,${data.toString('base64')}`,pointer:{...this.pointer,owner:this.takenOver?'you':'nova'}};
  }catch{return null}
  finally{await rm(path,{force:true}).catch(()=>{});}
 }
 async startWorker(){
  if(this.worker)return;
  const child=spawn('/usr/bin/python3',[INPUT_HELPER,VM_NAME],{env:{...process.env,LC_ALL:'C'},stdio:['pipe','pipe','pipe']});
  this.worker=child;child.stderr.on('data',data=>console.error(`[Nova VM input] ${String(data).slice(0,1000)}`));
  const lines=createInterface({input:child.stdout,crlfDelay:Infinity});
  const ready=new Promise((resolve,reject)=>{
   const timer=setTimeout(()=>reject(new Error('VirtualBox input API did not become ready.')),5000);
   child.once('error',error=>{clearTimeout(timer);reject(error)});
   child.once('exit',code=>{clearTimeout(timer);if(this.worker===child)reject(new Error(`VirtualBox input worker exited (${code??'unknown'}).`));});
   lines.on('line',line=>{
    let msg;try{msg=JSON.parse(line)}catch{return}
    if(msg.ready===true){clearTimeout(timer);resolve();return}
    if(msg.ready===false){clearTimeout(timer);reject(new Error(String(msg.error||'VirtualBox input API failed.')));return}
    const pending=this.pending.get(msg.id);if(!pending)return;this.pending.delete(msg.id);clearTimeout(pending.timer);msg.ok?pending.resolve(msg.result??true):pending.reject(new Error(String(msg.error||'VirtualBox input failed.')));
   });
  });
  child.on('exit',code=>{
   if(this.worker!==child)return;
   this.worker=null;this.takenOver=false;
   const error=new Error(`VirtualBox input worker exited (${code??'unknown'}).`);
   for(const pending of this.pending.values()){clearTimeout(pending.timer);pending.reject(error)}
   this.pending.clear();
  });
  try{await ready}catch(error){this.worker=null;child.kill();throw error}
 }
 request(payload){
  const id=String(++this.sequence);
  return new Promise((resolve,reject)=>{
   const timer=setTimeout(()=>{this.pending.delete(id);reject(new Error('VirtualBox input timed out.'))},4000);
   this.pending.set(id,{resolve,reject,timer});
   try{this.worker.stdin.write(JSON.stringify({id,...payload})+'\n')}catch(error){clearTimeout(timer);this.pending.delete(id);reject(error)}
  });
 }
 control(action,payload={}){
  const task=async()=>{
   if(action==='takeover'){await this.startWorker();this.takenOver=true;return {ok:true}}
   if(action==='return'){this.takenOver=false;await this.stopWorker();return {ok:true}}
   if(action!=='input'||!this.takenOver||!this.worker)return {ok:false,error:'Take over the isolated desktop before sending input.'};
   const result=await this.request({type:'input',payload:{...payload,width:this.width,height:this.height}});
   if(Number.isFinite(payload.x)&&Number.isFinite(payload.y))this.pointer={x:Math.max(0,Math.min(1,payload.x)),y:Math.max(0,Math.min(1,payload.y))};
   return {ok:true,...(result&&typeof result==='object'?result:{})};
  };
  const result=this.chain.then(task,task);this.chain=result.catch(()=>{});return result;
 }
 async stopWorker(){
  const child=this.worker;this.worker=null;
  if(!child)return;
  for(const pending of this.pending.values()){clearTimeout(pending.timer);pending.reject(new Error('VirtualBox input session closed.'));}
  this.pending.clear();
  await new Promise(resolve=>{const timer=setTimeout(()=>{child.kill();resolve()},1000);child.once('exit',()=>{clearTimeout(timer);resolve()});try{child.stdin.end()}catch{clearTimeout(timer);child.kill();resolve()}});
 }
 async close(){this.takenOver=false;await this.stopWorker();}
}
