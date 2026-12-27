import {voice} from './voice.mjs';
import {app,BrowserWindow,ipcMain,Menu,dialog,shell,clipboard} from 'electron';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {dirname,join} from 'node:path';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {appendFileSync,mkdirSync} from 'node:fs';
import {EmbeddedPowers as PowersClient} from './embedded-powers.mjs';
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
  ipcMain.on('powers:request',(event,type,text)=>{
   if(event.sender!==win?.webContents||event.senderFrame?.url!==entryURL||event.senderFrame!==win.webContents.mainFrame)return;
   if(type==='status')void client.check();
   else if(type==='chat'&&typeof text==='string'&&text.length<=4000&&!client.active){resetVisual();void client.send(text);}
   else if(type==='cancel'){resetVisual();client.cancel();}
  });
  win.on('focus',()=>{if(nativeLive){nativeLive=false;send({type:'native-handoff',state:'returned'});}});
  win.on('closed',()=>{resetVisual();client.cancel();win=null;});
  app.on('activate',()=>{if(win&&!win.isDestroyed()){win.show();win.focus();}});
  app.on('before-quit',()=>{try{client?.cancel();}catch{}});
  Menu.setApplicationMenu(Menu.buildFromTemplate([{label:'Powers Liquid',submenu:[{role:'quit'}]},{label:'View',submenu:[{role:'togglefullscreen'}]}]));
  void win.loadFile(entry);
 }).catch(error=>reportFatalMainError('Powers Liquid could not start',error));
 app.on('window-all-closed',()=>app.quit());
}
}
