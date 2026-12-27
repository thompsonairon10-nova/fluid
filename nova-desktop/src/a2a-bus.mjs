import {randomUUID} from 'node:crypto';

export const A2A_VERSION='0.3';
export function a2aEnvelope({from,to='*',type='message',taskId='',payload={}}={}){return {version:A2A_VERSION,id:randomUUID(),from:String(from||'desktop'),to:String(to||'*'),type:String(type||'message'),taskId:String(taskId||''),payload:payload&&typeof payload==='object'?payload:{value:payload},sentAt:new Date().toISOString()};}
export function isA2AEnvelope(value){return !!value&&value.version===A2A_VERSION&&typeof value.id==='string'&&typeof value.from==='string'&&typeof value.to==='string'&&typeof value.type==='string'&&typeof value.payload==='object'&&value.payload!==null;}
export class A2ABus{
 constructor(){this.peers=new Map();this.listeners=new Set();}
 register(peerId,send){if(typeof send!=='function')throw Error('A2A peer sender must be a function.');this.peers.set(String(peerId),send);return()=>this.peers.delete(String(peerId));}
 onMessage(listener){if(typeof listener!=='function')return()=>{};this.listeners.add(listener);return()=>this.listeners.delete(listener);}
 send(message){if(!isA2AEnvelope(message))throw Error('Invalid A2A envelope.');const targets=message.to==='*'?[...this.peers.keys()]:[message.to];for(const peer of targets){try{this.peers.get(peer)?.(message);}catch{}}for(const listener of this.listeners)try{listener(message);}catch{}return message.id;}
 broadcast(message){return this.send({...message,to:'*'});}
 unregister(peerId){return this.peers.delete(String(peerId));}
}
