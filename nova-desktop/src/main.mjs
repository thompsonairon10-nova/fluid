import {voice} from './voice.mjs';
import {app,BrowserWindow,ipcMain,Menu,dialog,shell,clipboard} from 'electron';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {dirname,join} from 'node:path';
import {execFile,spawn} from 'node:child_process';
import {promisify} from 'node:util';
import {appendFileSync,mkdirSync,rmSync} from 'node:fs';
import {readdir} from 'node:fs/promises';
import {homedir,availableParallelism,freemem,totalmem} from 'node:os';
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
let win,client,visualGeneration=0,browserAbort=null,browserTask=null,nativeLive=false;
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
 visualGeneration++;stopBrowser();if(browserTask?.completed){const stale=browserTask;browserTask=null;stale.stop?.();}if(nativeLive){nativeLive=false;send({type:'native-handoff',state:'returned'});}
}
async function normalizeSlashRequest(text){
 const raw=String(text||'').trim();
 const skill=raw.match(/^\/skill\s+(.+)$/is);
 if(skill){
  const names=await readSkillNames();
  const found=names.find(name=>skill[1].toLowerCase()===name.toLowerCase()||skill[1].toLowerCase().startsWith(name.toLowerCase()+' '));
  if(found)return `Use the skill ${found} for this task.${skill[1].slice(found.length).trim()?` ${skill[1].slice(found.length).trim()}`:''}`;
 }
 const engine=raw.match(/^\/([^\s]+)(?:\s+([\s\S]*))?$/);
 if(!engine)return raw;
 try{
  const {ENGINE_REGISTRY}=await import(join(base,'../Nova-Powers-CLI/nova-engine-registry.mjs'));
  const descriptor=ENGINE_REGISTRY.find(item=>item.id.toLowerCase()===engine[1].toLowerCase());
  if(!descriptor)return raw;
  return `Use the ${descriptor.id} engine for this task.${engine[2]?` ${engine[2]}`:''}`;
 }catch{return raw}
}
async function readSkillNames(){
 const names=[];
 async function walk(dir){for(const item of await readdir(dir,{withFileTypes:true})){if(item.name.startsWith('.'))continue;const path=join(dir,item.name);if(item.isDirectory())await walk(path);else if(item.isFile()&&item.name.toLowerCase().endsWith('.md'))names.push(item.name.slice(0,-3));}}
 await walk(join(base,'../Nova-Powers-CLI/skills')).catch(()=>{});
 return [...new Set(names)].sort((a,b)=>b.length-a.length);
}
const waiting=[];
const GiB=1024**3;
let retry;
let pasteGestureAt=0;
function schedule(){
 clearTimeout(retry);
 const capacity=Math.max(1,Math.min(availableParallelism()-1,Math.floor(totalmem()/GiB/3)));
 while(waiting.length && taskWorkers.size<capacity){
  if(taskWorkers.size>0&&freemem()<GiB*(1+taskWorkers.size*.5)){
   retry=setTimeout(schedule,2000);
   return;
  }
  const item=waiting[0];
  try{startParallelTask(item.text||item);waiting.shift()}
  catch(error){item.attempts=(item.attempts||0)+1;if(item.attempts<3){waiting.push(waiting.shift());retry=setTimeout(schedule,500)}else{waiting.shift();send({type:'failure',message:`Task could not start after ${item.attempts} attempts: ${error.message}`})}}
 }
 if(!waiting.length&&!taskWorkers.size&&!client?.active)send({type:'idle'});
}
function stopTasks(){
 waiting.length=0;
 clearTimeout(retry);
 for(const task of taskWorkers.values())task.stop();
 if(browserTask?.active)browserTask.stop?.();
}
function startParallelTask(text){
 if(browserTask?.completed){const stale=browserTask;browserTask=null;stale.stop?.();}
 const taskId=`task-${randomUUID()}`;
 const workspace=join(process.env.NOVA_FLUID_WORKSPACE||join(homedir(),'NovaProjects'),taskId);
 const sessionDir=join(app.getPath('userData'),'task-sessions',taskId);
 mkdirSync(workspace,{recursive:true,mode:0o700});mkdirSync(sessionDir,{recursive:true,mode:0o700});
 const bin=resolveNodeBinary();
 const child=spawn(bin,[join(base,'powers-worker.mjs')],{cwd:workspace,env:workerEnv(process.env,{NOVA_FLUID_WORKSPACE:workspace,NOVA_NODE_BIN:bin,NOVA_PROJECTS:workspace,NOVA_FLUID_SESSION_DIR:sessionDir,NOVA_FLUID_APP_DATA_DIR:app.getPath('userData'),NOVA_PROJECTS_DIR:workspace,NOVA_AGENT_ID:taskId}),stdio:['pipe','pipe','pipe']});
 const task={id:taskId,child,buffer:'',startedAt:Date.now(),active:true,pending:new Map(),controller:new AbortController()};taskWorkers.set(taskId,task);
 task.request=(op,payload={},timeout=12000)=>new Promise((resolve,reject)=>{
  if(!task.active)return reject(new Error('The browser connection has stopped.'));
  const id=randomUUID();const timer=setTimeout(()=>{task.pending.delete(id);reject(new Error('Browser control timed out.'))},timeout);
  task.pending.set(id,{resolve,reject,timer});
  try{child.stdin.write(JSON.stringify({id,op,...payload})+'\n')}catch(error){clearTimeout(timer);task.pending.delete(id);reject(error)}
 });
 task.browserFrame=async signal=>signal?.aborted?null:task.request('browserFrame',{},15000);
 task.browserControl=(action,payload)=>task.request('browserControl',{action,payload},10000);
 a2a.register(taskId,message=>{try{child.stdin.write(JSON.stringify({op:'a2a',message})+'\n');}catch{}});
 const requestId=randomUUID();
 let stopped=false,killTimer;
 let keepWorkspace=true;
 function finish(event){
  if(stopped)return;
  stopped=true;
  task.active=false;task.controller.abort();
  for(const item of task.pending.values()){clearTimeout(item.timer);item.reject(new Error('The browser connection stopped.'))}task.pending.clear();
  a2a.unregister(taskId);
  keepWorkspace=Boolean(event);
  if(event)send({...event,taskId});
  child.stdin.end();
  child.kill('SIGTERM');
  killTimer=setTimeout(()=>child.kill('SIGKILL'),1500);
 }
 task.stop=()=>finish();
 child.stdin.on('error',()=>finish({type:'failure',message:'The work process input closed.'}));
 child.stdout.setEncoding('utf8');
 child.stdout.on('data',chunk=>{
  task.buffer+=chunk;
  let index;
  while(!stopped&&(index=task.buffer.indexOf('\n'))>=0){
   const line=task.buffer.slice(0,index);
   task.buffer=task.buffer.slice(index+1);
   let msg;
   try{msg=JSON.parse(line)}catch{continue}
   const pending=typeof msg?.id==='string'?task.pending.get(msg.id):null;
   if(pending){task.pending.delete(msg.id);clearTimeout(pending.timer);msg.ok?pending.resolve(msg.result):pending.reject(new Error(String(msg.error||'Browser request failed')));continue}
   if(msg?.op==='opening'&&msg.target?.kind==='browser'){
    task.resolveBrowserReady?.(false);task.browserOpened=true;task.browserReadyPromise=new Promise(resolve=>{task.resolveBrowserReady=resolve});browserTask=task;void actualOpening(msg.target,task.controller.signal,task).catch(error=>logLine(`browser view failed task=${taskId} error=${error.message}`));
   }else if(msg?.op==='peer'&&msg.message&&typeof msg.message==='object'){
    a2a.send(msg.message);
   }else if(msg?.op==='peer' && ['started','finished','failed'].includes(msg.status)){
    a2a.broadcast(a2aEnvelope({from:taskId,type:'agent.status',taskId,payload:{status:msg.status}}));
   }else if(msg?.op==='event'&&msg.event){
    if(!['idle','delta','reset','a2a-received'].includes(msg.event.type))send({...msg.event,taskId});
   }else if(msg?.id===requestId && typeof msg.ok==='boolean'){
    if(msg.ok&&task.browserOpened){
     void task.browserReadyPromise?.then(ready=>{
      if(!ready){finish(null);return;}
      task.completed=true;taskWorkers.delete(taskId);send({type:'idle',taskId});schedule();
     }).catch(()=>finish(null));
    }
    else finish(msg.ok?null:{type:'failure',message:String(msg.error||'The work did not complete.').slice(0,300)});
   }
  }
 });
 child.stderr.on('data',chunk=>{if(!stopped)send({type:'terminal-output',channel:'stderr',text:String(chunk).slice(0,4000),taskId})});
 child.on('error',error=>finish({type:'failure',message:error.message}));
 child.on('close',()=>{
  if(!stopped)finish({type:'failure',message:'The work stopped unexpectedly.'});
  clearTimeout(killTimer);
  taskWorkers.delete(taskId);
  if(browserTask===task){browserTask=null;resetVisual();}
  if(!keepWorkspace){try{rmSync(workspace,{recursive:true,force:true});}catch(error){logLine(`workspace cleanup failed task=${taskId} error=${error.message}`);}}
  schedule();
 });
 child.stdin.write(JSON.stringify({id:requestId,op:'send',text,selection:client?.selection||null})+'\n');
 send({type:'state',message:'Working on your request…',taskId});
 return taskId;
}
async function actualOpening(target,signal,source=client){
 const token=++visualGeneration;stopBrowser();
 if(target.kind==='browser'){
  const controller=new AbortController();browserAbort=controller;
  while(!controller.signal.aborted&&!signal?.aborted&&token===visualGeneration){
   try{const frame=await source.browserFrame(controller.signal);if(!frame){source.resolveBrowserReady?.(false);source.resolveBrowserReady=null;break;}if(token!==visualGeneration||controller.signal.aborted||!source.active){source.resolveBrowserReady?.(false);source.resolveBrowserReady=null;break;}source.resolveBrowserReady?.(true);source.resolveBrowserReady=null;send(frame);}
   catch{break;}
   await new Promise(resolve=>setTimeout(resolve,850));
  }
  source.resolveBrowserReady?.(false);source.resolveBrowserReady=null;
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
  process.env.NOVA_FLUID_APP_DATA_DIR=app.getPath('userData');
  logLine(`ready pid=${process.pid} execPath=${process.execPath}`);
  win=new BrowserWindow({width:960,height:640,minWidth:480,minHeight:360,backgroundColor:'#000000',title:'Powers Liquid Classic Rain',titleBarStyle:process.platform==='darwin'?'hiddenInset':'default',webPreferences:{preload:join(base,'preload.cjs'),contextIsolation:true,nodeIntegration:false,sandbox:true,webSecurity:true,webviewTag:false,partition:'powers-body'}});
  win.webContents.on('before-input-event',(_event,input)=>{if(input.type==='keyDown'&&(input.meta||input.control)&&String(input.key||'').toLowerCase()==='v')pasteGestureAt=Date.now();});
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
   if(event.type==='idle'&&!browserTask?.active)stopBrowser();
   send(event);
  },opening:(target,signal)=>actualOpening(target,signal)});
  ipcMain.handle('powers:catalog',async(e,v)=>{
    if(e.sender!==win?.webContents||e.senderFrame!==win.webContents.mainFrame||e.senderFrame.url!==entryURL)throw Error('Invalid frame');
    if(v==='active')return client.selection||null;
    return client.catalog(v)
  });
  ipcMain.handle('powers:settings',async(e)=>{
   if(e.sender!==win?.webContents||e.senderFrame!==win.webContents.mainFrame||e.senderFrame.url!==entryURL)throw Error('Invalid frame');
   return client.settingsSnapshot();
  });
  ipcMain.handle('powers:settings-provider-key',async(e,provider,key)=>{
   if(e.sender!==win?.webContents||e.senderFrame!==win.webContents.mainFrame||e.senderFrame.url!==entryURL)throw Error('Invalid frame');
   if(taskWorkers.size)throw Error('Wait for active work to finish before changing provider keys.');
   if(!['openrouter','nvidia','experiential','omniroute'].includes(provider)||typeof key!=='string'||key.length>8192)throw Error('Invalid provider key request.');
   return client.saveProviderKey(provider,key);
  });
  ipcMain.handle('powers:settings-approval',async(e,required)=>{
   if(e.sender!==win?.webContents||e.senderFrame!==win.webContents.mainFrame||e.senderFrame.url!==entryURL)throw Error('Invalid frame');
   if(taskWorkers.size)throw Error('Wait for active work to finish before changing approval gates.');
   if(typeof required!=='boolean')throw Error('Invalid approval setting.');
   return client.setApprovalRequired(required);
  });
  ipcMain.handle('powers:slash-catalog',async(e)=>{
   if(e.sender!==win?.webContents||e.senderFrame!==win.webContents.mainFrame||e.senderFrame.url!==entryURL)throw Error('Invalid frame');
   const {ENGINE_REGISTRY}=await import(join(base,'../Nova-Powers-CLI/nova-engine-registry.mjs'));
   const skills=await readSkillNames();
   return {engines:ENGINE_REGISTRY.map(item=>({command:item.id,label:item.title,detail:item.route})),skills:skills.sort().map(name=>({command:`skill ${name}`,label:name,detail:'Load this skill for the task'}))};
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
  ipcMain.handle('powers:paste-text',async(e)=>{
   if(e.sender!==win?.webContents||e.senderFrame!==win.webContents.mainFrame||e.senderFrame.url!==entryURL)throw Error('Invalid frame');
   if(Date.now()-pasteGestureAt>1000)throw Error('Paste requires a recent keyboard shortcut');
   pasteGestureAt=0;
   return clipboard.readText().slice(0,4000);
  });
  ipcMain.handle('powers:browser-control',async(e,action,payload={})=>{
   if(e.sender!==win?.webContents||e.senderFrame!==win.webContents.mainFrame||e.senderFrame.url!==entryURL)throw Error('Invalid frame');
   if(!['takeover','return','input'].includes(action))throw Error('Unsupported browser control action.');
   const source=browserTask?.active?browserTask:client;
   if(!source?.active)throw Error('There is no active isolated browser session.');
   if(action==='input'){
    if(!payload||typeof payload!=='object'||!['move','click','down','up','scroll','type','press'].includes(payload.type))throw Error('Unsupported browser input.');
    if((['move','click','down'].includes(payload.type)||(payload.type==='up'&&(payload.x!==undefined||payload.y!==undefined)))&&(!Number.isFinite(payload.x)||!Number.isFinite(payload.y)||payload.x<0||payload.x>1||payload.y<0||payload.y>1))throw Error('Invalid browser pointer position.');
    if(payload.type==='scroll'&&(!Number.isFinite(payload.deltaY)||Math.abs(payload.deltaY)>1800))throw Error('Invalid browser scroll amount.');
    if(payload.type==='type'&&(typeof payload.text!=='string'||payload.text.length>1000||/[\u0000]/.test(payload.text)))throw Error('Browser typing is limited to 1,000 characters.');
    if(payload.type==='press'&&(typeof payload.key!=='string'||payload.key.length>40))throw Error('Invalid browser key.');
   }
   return source.browserControl(action,payload);
  });
  ipcMain.on('powers:request',(event,type,text,lane='task')=>{
   if(event.sender!==win?.webContents||event.senderFrame?.url!==entryURL||event.senderFrame!==win.webContents.mainFrame)return;
   if(type==='status')void client.check();
   else if(type==='chat'&&lane==='conversation'&&typeof text==='string'&&!text.startsWith('/')&&typeof text==='string'&&text.length<=4000){void normalizeSlashRequest(text).then(request=>client.chat(request));}
   else if(type==='chat'&&(lane==='task'||String(text).startsWith('/'))&&typeof text==='string'&&text.length<=4000){if(!taskWorkers.size)resetVisual();void normalizeSlashRequest(text).then(request=>{waiting.push({text:request,attempts:0});schedule()});}
   else if(type==='cancel'){resetVisual();stopTasks();client.cancel();send({type:'idle'});}
  });
  win.on('focus',()=>{if(nativeLive){nativeLive=false;send({type:'native-handoff',state:'returned'});}});
  win.on('closed',()=>{resetVisual();stopTasks();client.cancel();win=null;});
  app.on('activate',()=>{if(win&&!win.isDestroyed()){win.show();win.focus();}});
  app.on('before-quit',()=>{stopTasks();try{client?.cancel();}catch{}});
  Menu.setApplicationMenu(Menu.buildFromTemplate([{label:'Powers Liquid',submenu:[{role:'quit'}]},{label:'View',submenu:[{role:'togglefullscreen'}]}]));
  void win.loadFile(entry);
 }).catch(error=>reportFatalMainError('Powers Liquid could not start',error));
 app.on('window-all-closed',()=>app.quit());
}
}
