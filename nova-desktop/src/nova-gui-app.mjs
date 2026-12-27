import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {desktopLease} from '../Nova-Powers-CLI/nova-desktop-control.mjs';
const run=promisify(execFile);
const bundles=new Map(Object.entries({
 'calculator':'com.apple.calculator','system settings':'com.apple.systempreferences',
 'settings':'com.apple.systempreferences','system preferences':'com.apple.systempreferences',
 'browser':'com.apple.Safari','safari':'com.apple.Safari','google chrome':'com.google.Chrome',
 'chrome':'com.google.Chrome','firefox':'org.mozilla.firefox','brave browser':'com.brave.Browser',
 'microsoft edge':'com.microsoft.edgemac','notes':'com.apple.Notes','finder':'com.apple.finder',
 'mail':'com.apple.mail','calendar':'com.apple.iCal','music':'com.apple.Music',
 'photos':'com.apple.Photos','terminal':'com.apple.Terminal'
}));
export async function launchGui(act,signal,dispatch=run,leaseState=desktopLease){
 const lease=leaseState();
 if(lease.takenOver)return {ok:false,error:'The owner currently controls the Mac. Return control to Nova before opening an app.'};
 const raw=String(act.app??act.name??act.target??'').trim();
 const isAppPath=raw.startsWith('/')&&/\.app$/i.test(raw);
 const name=isAppPath?raw:raw.replace(/\.app$/i,'');
 const bundle=isAppPath?null:bundles.get(name.toLowerCase());
 if(!name||name.length>240||/[\u0000-\u001f;&|<>`$!]/.test(name)||[act.args,act.arguments,act.cmd,act.command,act.url].some(v=>v!=null&&(!Array.isArray(v)||v.length)))return {ok:false,error:'Specify one Mac GUI app name or .app path without arguments.'};
 if(signal?.aborted)return {ok:false,error:'Cancelled before launch.'};
 const openingTarget=bundle?{kind:'bundle',target:bundle}:isAppPath?{kind:'path',target:name}:{kind:'name',target:name};
 const args=bundle?['-b',bundle]:['-a',name];
 try{await dispatch('/usr/bin/open',args,{timeout:8000,signal});return {ok:true,app:name,bundle:bundle||null,openingTarget,verified:false,summary:'Launch requested. Verify the foreground window.'}}
 catch{return {ok:false,app:name,error:'macOS could not open the requested app.'}}
}
