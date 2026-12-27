import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {desktopLease} from '../Nova-Powers-CLI/nova-desktop-control.mjs';
import {macDesktop} from '../Nova-Powers-CLI/nova-macos-desktop.mjs';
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
export async function openMacUrl(raw,signal,dispatch=run,leaseState=desktopLease,browserResolver=()=>macDesktop('default-browser')){
 const lease=leaseState();
 if(lease.takenOver)return {ok:false,error:'The owner currently controls the Mac. Return control to Nova before opening a browser page.'};
 let url;
 try{
  const value=String(raw??'').trim();
  url=new URL(/^www\./i.test(value)||!/^https?:\/\//i.test(value)?`https://${value}`:value);
  if(!['http:','https:'].includes(url.protocol)||!url.hostname||url.username||url.password||url.href.length>2048)return {ok:false,error:'Enter a valid public HTTP or HTTPS address.'};
 }catch{return {ok:false,error:'Enter a valid public HTTP or HTTPS address.'};}
 if(signal?.aborted)return {ok:false,error:'Cancelled before opening the browser page.'};
 try{
  const browser=await browserResolver();
  if(!browser?.ok||typeof browser.path!=='string'||!browser.path.startsWith('/'))return {ok:false,error:browser?.error||'macOS could not identify the default web browser.'};
  await dispatch('/usr/bin/open',['-a',browser.path,url.toString()],{timeout:8000,signal});
  return {ok:true,url:url.toString(),browser:browser.path,verified:false,summary:'Sent the page to the default visible macOS browser.'};
 }catch{return {ok:false,url:url.toString(),error:'macOS could not open the requested browser page.'};}
}
