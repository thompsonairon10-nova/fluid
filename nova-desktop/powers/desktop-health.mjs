import {instantLocalReply} from './nova-instant-local.mjs';
let current;
export function bindDesktopRuntime(check){current=check}
export function desktopHealth(){
 let up=false;
 try{up=current?.()===true&&instantLocalReply('What time is it?')?.kind==='time'}catch{}
 return {name:'embedded-powers',url:'app://powers/runtime',ok:up,up,status:null,checkedAt:new Date().toISOString()}
}
