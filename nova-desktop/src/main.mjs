import {voice} from './voice.mjs';
import {app,BrowserWindow,ipcMain,Menu,dialog,shell,clipboard} from 'electron';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {dirname,join} from 'node:path';
import {execFile,spawn} from 'node:child_process';
import {promisify} from 'node:util';
import {appendFileSync,mkdirSync} from 'node:fs';
import {readdir} from 'node:fs/promises';
import {homedir} from 'node:os';
import {randomUUID} from 'node:crypto';
import {EmbeddedPowers as PowersClient} from './embedded-powers.mjs';
import {resolveNodeBinary,workerEnv} from './node-bin.mjs';
import {A2ABus,a2aEnvelope} from './a2a-bus.mjs';
import {safeScreenText} from './guard.mjs';
import {guardOutputPipe} from './stdio.mjs';

// Refuse Node-helper argv. Syntax checkers that still spawn this binary
// must not open a second GUI or replace the live session.
const helperArg = process.argv.find(arg => arg === '--check' || arg === '--input-type' || arg === '-e' || arg === '--eval' || arg === '-p');
if (helperArg) {
 console.error(`[Powers Liquid] Refusing GUI start for Node helper argument ${helperArg}`);
 process.exit(2);
}

const exec=promisify(execFile);
const base=dirname(fileURLToPath(import.meta.url)),entry=join(base,'../build/web/index.html'),entryURL=pathToFileURL(entry).href;
let win,client,visualGeneration=0,browserAbort=null,nativeLive=false;
const taskWorkers=new Map();
const a2a=new A2ABus();
let fatalDialogShown=false;
function logLine(line){
 try{
  const dir=join(app.getPath('userData'),'logs');
  mkdirSync(dir,{recursive:true});
  appendFileSync(join(dir,'main.log'),`${new Date().toISOString()} ${line}\n`);
 }catch{}
}
function reportFatalMainError(label,error){
 const detail=error instanceof Error?`${error.name}: ${error.message}\n\n${error.stack||''}`:String(error);
 const message=detail.slice(0,12000);
 console.error(`[Powers Liquid] ${label}:\n${detail}`);
 logLine(`${label}: ${detail}`);
 if(!fatalDialogShown){fatalDialogShown=true;dialog.showErrorBox(label,message);}
}
guardOutputPipe(process.stdout,()=>{});
guardOutputPipe(process.stderr,()=>{});
process.on('uncaughtException',error=>reportFatalMainError('Powers Liquid main-process error',error));
process.on('unhandledRejection',reason=>reportFatalMainError('Powers Liquid main-process rejection',reason));
const send=e=>{if(e?.text)e={...e,text:safeScreenText(e.text,100000)};if(e?.message)e={...e,message:safeScreenText(e.message,300)};if(e?.log)e={...e,log:safeScreenText(e.log,24000)};if(win&&!win.isDestroyed()&&!win.webContents.isDestroyed())win.webContents.send('powers:event',e);};
function stopBrowser(){browserAbort?.abort();browserAbort=null;send({type:'browser-close'});}
function resetVisual(){
 visualGeneration++;stopBrowser();if(nativeLive){nativeLive=false;send({type:'native-handoff',state:'returned'});}
}
async function normalizeSlashRequest(text){
 const raw=String(text||'').trim();
 const skill=raw.match(/^\/skill\s+([^\s]+)(?:\s+([\s\S]*))?$/i);
 if(skill)return `Use the skill ${skill[1]} for this task.${skill[2]?` ${skill[2]}`:''}`;
 const engine=raw.match(/^\/([^\s]+)(?:\s+([\s\S]*))?$/);
 if(!engine)return raw;
 try{
  const {ENGINE_REGISTRY}=await import(join(base,'../Nova-Powers-CLI/nova-engine-registry.mjs'));
  const descriptor=ENGINE_REGISTRY.find(item=>item.id.toLowerCase()===engine[1].toLowerCase());
  if(!descriptor)return raw;
  return `Use the ${descriptor.id} engine for this task.${engine[2]?` ${engine[2]}`:''}`;
 }catch{return raw}
}
function startParallelTask(text){
 const taskId=`task-${randomUUID()}`;
 const workspace=process.env.NOVA_FLUID_WORKSPACE||join(homedir(),'NovaProjects');
 const sessionDir=join(app.getPath('userData'),'task-sessions',taskId);
 try{mkdirSync(workspace,{recursive:true});mkdirSync(sessionDir,{recursive:true});}catch{}
 const bin=resolveNodeBinary();
 const child=spawn(bin,[join(base,'powers-worker.mjs')],{cwd:workspace,env:workerEnv(process.env,{NOVA_FLUID_WORKSPACE:workspace,NOVA_NODE_BIN:bin,NOVA_PROJECTS:workspace,NOVA_FLUID_SESSION_DIR:sessionDir}),stdio:['pipe','pipe','pipe']});
 const task={id:taskId,child,buffer:'',startedAt:Date.now()};taskWorkers.set(taskId,task);
 a2a.register(taskId,message=>{try{child.stdin.write(JSON.stringify({op:'a2a',message})+'\n');}catch{}});
 const finish=(event)=>{if(taskWorkers.get(taskId)!==task)return;taskWorkers.delete(taskId);a2a.unregister(taskId);if(event)send({...event,taskId});if(!taskWorkers.size&&!client?.active)send({type:'idle'});};
 child.stdout.setEncoding('utf8');child.stderr.setEncoding('utf8');
 child.stdout.on('data',chunk=>{task.buffer+=chunk;let index;while((index=task.buffer.indexOf('\n'))>=0){const line=task.buffer.slice(0,index);task.buffer=task.buffer.slice(index+1);if(!line.trim())continue;let msg;try{msg=JSON.parse(line);}catch{continue}if(msg.op==='event'&&msg.event){if(msg.event.type==='a2a'&&msg.event.message)a2a.send(msg.event.message);else if(msg.event.type!=='idle')send({...msg.event,taskId});continue}if(msg.id&&msg.ok!==undefined){if(msg.ok===false)finish({type:'failure',message:String(msg.error||'Task worker failed').slice(0,300)});else finish(null);}}});
 child.stderr.on('data',chunk=>{const value=String(chunk||'').trim();if(value)send({type:'terminal-output',channel:'stderr',text:value.slice(0,4000),taskId});});
 child.on('error',error=>finish({type:'failure',message:String(error?.message||error).slice(0,300)}));
 child.on('exit',(code,signal)=>{if(taskWorkers.has(taskId))finish({type:'failure',message:`Task worker stopped${code!=null?` with exit code ${code}`:signal?` after ${signal}`:''}.`});});
 child.stdin.write(JSON.stringify({id:randomUUID(),op:'send',text,messages:[],selection:client?.selection||null})+'\n');
 a2a.broadcast(a2aEnvelope({from:'fluid-desktop',type:'agent.ready',taskId,payload:{agentId:taskId,role:'task-worker',startedAt:task.startedAt}}));
 send({type:'state',message:`Task ${taskWorkers.size} is working in its own worker.`,taskId});
 return taskId;
}
async function actualOpening(target,signal){
 const token=++visualGeneration;stopBrowser();
 if(target.kind==='browser'){
  const controller=new AbortController();browserAbort=controller;
  while(!controller.signal.aborted&&!signal.aborted&&token===visualGeneration){
   try{const frame=await client.browserFrame(controller.signal);if(!frame)break;if(token!==visualGeneration||controller.signal.aborted||!client.active)break;send(frame);}
   catch{break;}
   await new Promise(resolve=>setTimeout(resolve,850));
  }
  if(browserAbort===controller){browserAbort=null;send({type:'browser-close'});}
  return;
 }
 if(process.platform!=='darwin'||!['bundle','name','path'].includes(target.kind))return;
 const helper=join(base,'../build/native-window-probe');
 send({type:'native-handoff',state:'preparing'});
 for(let attempt=0;attempt<10;attempt++){
  if(signal.aborted||token!==visualGeneration)return;
  try{
   const {stdout}=await exec(helper,[target.kind,target.target],{timeout:1500,maxBuffer:16384});
   const info=JSON.parse(stdout);
   if(info.visible===true&&typeof info.app==='string'&&token===visualGeneration&&!signal.aborted){
    nativeLive=true;send({type:'native-handoff',state:'live',app:info.app.slice(0,100)});return;
   }
  }catch{break;}
  await new Promise(resolve=>setTimeout(resolve,200));
 }
 if(token===visualGeneration&&!signal.aborted)send({type:'native-handoff',state:'unavailable'});
}
if(!helperArg){
if(!app.requestSingleInstanceLock()){app.quit();}
else{
 app.on('second-instance',(_event,argv)=>{
  logLine(`second-instance argv=${JSON.stringify(argv||[])}`);
  if(win){if(win.isMinimized())win.restore();win.focus();}
 });
 app.whenReady().then(()=>{
  process.env.NOVA_FLUID_SESSION_DIR=app.getPath('userData');
  logLine(`ready pid=${process.pid} execPath=${process.execPath}`);
  win=new BrowserWindow({width:960,height:640,minWidth:480,minHeight:360,backgroundColor:'#000000',title:'Powers Liquid Classic Rain',titleBarStyle:process.platform==='darwin'?'hiddenInset':'default',webPreferences:{preload:join(base,'preload.cjs'),contextIsolation:true,nodeIntegration:false,sandbox:true,webSecurity:true,webviewTag:false,partition:'powers-body'}});
  win.webContents.setWindowOpenHandler(()=>({action:'deny'}));
  win.webContents.on('will-navigate',(event,url)=>{if(url!==entryURL)event.preventDefault();});
  win.webContents.on('will-attach-webview',event=>event.preventDefault());
  win.webContents.on('render-process-gone',(_event,details)=>{
   logLine(`renderer gone reason=${details?.reason||''} exit=${details?.exitCode??''}`);
   send({type:'failure',message:'The interface process stopped. Conversation in this window may need a reload; Fluid itself stayed open.'});
  });
  win.webContents.on('did-finish-load',()=>{logLine(`loaded ${win.webContents.getURL()}`);send(client.historyEvent?.());});
  voice(win,entryURL,send);
  client=new PowersClient({emit:event=>{
   if(event.type==='connection')console.log('Powers runtime', event.embedded===true,event.connected===true);
   if(event.type==='failure')resetVisual();
   if(event.type==='idle')stopBrowser();
   send(event);
  },opening:(target,signal)=>actualOpening(target,signal)});
  ipcMain.handle('powers:catalog',async(e,v)=>{
    if(e.sender!==win?.webContents||e.senderFrame!==win.webContents.mainFrame||e.senderFrame.url!==entryURL)throw Error('Invalid frame');
    if(v==='active')return client.selection||null;
    return client.catalog(v)
  });
  ipcMain.handle('powers:slash-catalog',async(e)=>{
   if(e.sender!==win?.webContents||e.senderFrame!==win.webContents.mainFrame||e.senderFrame.url!==entryURL)throw Error('Invalid frame');
   const {ENGINE_REGISTRY}=await import(join(base,'../Nova-Powers-CLI/nova-engine-registry.mjs'));
   const skillsRoot=join(base,'../Nova-Powers-CLI/skills');
   const skills=[];
   async function walk(dir){
    for(const item of await readdir(dir,{withFileTypes:true})){
     if(item.name.startsWith('.'))continue;
     const path=join(dir,item.name);
     if(item.isDirectory())await walk(path);
     else if(item.isFile()&&item.name.toLowerCase().endsWith('.md'))skills.push(item.name.replace(/\.md$/i,''));
    }
   }
   await walk(skillsRoot).catch(()=>{});
   return {engines:ENGINE_REGISTRY.map(item=>({command:item.id,label:item.title,detail:item.route})),skills:[...new Set(skills)].sort().map(name=>({command:`skill ${name}`,label:name,detail:'Load this skill for the task'}))};
  });
  ipcMain.handle('powers:open-external',async(e,value)=>{
   if(e.sender!==win?.webContents||e.senderFrame!==win.webContents.mainFrame||e.senderFrame.url!==entryURL)throw Error('Invalid frame');
   const url=new URL(String(value||''));
   if(!['http:','https:','mailto:','tel:'].includes(url.protocol))throw Error('Unsupported link type');
   await shell.openExternal(url.toString());return true;
  });
  ipcMain.handle('powers:copy-text',async(e,value)=>{
   if(e.sender!==win?.webContents||e.senderFrame!==win.webContents.mainFrame||e.senderFrame.url!==entryURL)throw Error('Invalid frame');
   if(typeof value!=='string'||value.length>12000)throw Error('Invalid copy text');
   clipboard.writeText(value);return true;
  });
  ipcMain.on('powers:request',(event,type,text,lane='task')=>{
   if(event.sender!==win?.webContents||event.senderFrame?.url!==entryURL||event.senderFrame!==win.webContents.mainFrame)return;
   if(type==='status')void client.check();
   else if(type==='chat'&&lane==='conversation'&&typeof text==='string'&&text.length<=4000){void client.chat(text);}
   else if(type==='chat'&&lane==='task'&&typeof text==='string'&&text.length<=4000){if(!taskWorkers.size)resetVisual();void normalizeSlashRequest(text).then(request=>startParallelTask(request));}
   else if(type==='cancel'){resetVisual();for(const task of taskWorkers.values()){a2a.unregister(task.id);try{task.child.kill('SIGTERM');}catch{}}taskWorkers.clear();client.cancel();send({type:'idle'});}
  });
  win.on('focus',()=>{if(nativeLive){nativeLive=false;send({type:'native-handoff',state:'returned'});}});
  win.on('closed',()=>{resetVisual();for(const task of taskWorkers.values()){a2a.unregister(task.id);try{task.child.kill('SIGTERM');}catch{}}taskWorkers.clear();client.cancel();win=null;});
  app.on('activate',()=>{if(win&&!win.isDestroyed()){win.show();win.focus();}});
  app.on('before-quit',()=>{try{client?.cancel();}catch{}});
  Menu.setApplicationMenu(Menu.buildFromTemplate([{label:'Powers Liquid',submenu:[{role:'quit'}]},{label:'View',submenu:[{role:'togglefullscreen'}]}]));
  void win.loadFile(entry);
 }).catch(error=>reportFatalMainError('Powers Liquid could not start',error));
 app.on('window-all-closed',()=>app.quit());
}
}
