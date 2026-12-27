import test from 'node:test';
import assert from 'node:assert/strict';
import {launchGui} from '../nova-gui-app.mjs';
import {openMacUrl} from '../../src/nova-gui-app.mjs';
import {normalizeDesktopLease} from '../nova-desktop-control.mjs';
test('expired owner takeover no longer blocks Mac actions, but an active takeover still does',()=>{
 assert.equal(normalizeDesktopLease({owner:true,until:900},1000).takenOver,false);
 assert.equal(normalizeDesktopLease({owner:true,until:1100},1000).takenOver,true);
 assert.equal(normalizeDesktopLease({owner:false,until:1100},1000).takenOver,false);
});
test('known GUI app dispatches fixed bundle once with no shell; receipt is not visibility proof',async()=>{
 const calls=[];const r=await launchGui({app:'Calculator'},undefined,async(...a)=>calls.push(a));
 assert.equal(r.verified,false);assert.equal(calls.length,1);
 assert.deepEqual(calls[0].slice(0,2),['/usr/bin/open',['-b','com.apple.calculator']]);
});
test('unlisted GUI apps use argv-only LaunchServices and return a native handoff target',async()=>{
 const calls=[];const result=await launchGui({app:'Preview'},undefined,async(...a)=>calls.push(a));
 assert.equal(result.ok,true);assert.deepEqual(result.openingTarget,{kind:'name',target:'Preview'});
 assert.deepEqual(calls[0].slice(0,2),['/usr/bin/open',['-a','Preview']]);
 const custom=await launchGui({app:'/Applications/Custom Tool.app'},undefined,async(...a)=>calls.push(a));
 assert.deepEqual(custom.openingTarget,{kind:'path',target:'/Applications/Custom Tool.app'});
 assert.deepEqual(calls[1].slice(0,2),['/usr/bin/open',['-a','/Applications/Custom Tool.app']]);
});
test('arguments, compound text, and cancelled requests never dispatch',async()=>{
 const calls=[];const send=async(...v)=>calls.push(v);
 for(const a of [{app:'Calculator',args:['x']},{app:'Safari; echo test'},{app:'Notes',command:'extra'}])assert.equal((await launchGui(a,undefined,send)).ok,false);
 assert.equal((await launchGui({app:'Notes'},AbortSignal.abort(),send)).ok,false);assert.equal(calls.length,0);
});
test('active owner takeover blocks GUI launch without invoking LaunchServices',async()=>{
 const calls=[];const result=await launchGui({app:'Preview'},undefined,async(...a)=>calls.push(a),()=>({takenOver:true}));
 assert.equal(result.ok,false);assert.match(result.error,/owner currently controls the Mac/);assert.equal(calls.length,0);
});
test('Mac browser URLs use LaunchServices, reject credentials, and respect owner takeover',async()=>{
 const calls=[];
 const opened=await openMacUrl('https://example.com',undefined,async(...args)=>calls.push(args),()=>({takenOver:false}),async()=>({ok:true,path:'/Applications/Firefox.app'}));
 assert.equal(opened.ok,true);assert.equal(opened.url,'https://example.com/');
 assert.deepEqual(calls[0].slice(0,2),['/usr/bin/open',['-a','/Applications/Firefox.app','https://example.com/']]);
 assert.equal(calls.length,1,'opening a Mac browser URL must not dispatch a second action to the phone');
 const rejected=await openMacUrl('https://user:pass@example.com',undefined,async(...args)=>calls.push(args),()=>({takenOver:false}));
 assert.equal(rejected.ok,false);assert.equal(calls.length,1);
 const paused=await openMacUrl('https://example.com',undefined,async(...args)=>calls.push(args),()=>({takenOver:true}));
 assert.equal(paused.ok,false);assert.equal(calls.length,1);
});
