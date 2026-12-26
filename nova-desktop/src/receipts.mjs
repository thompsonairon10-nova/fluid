// Everything here is observation only. No tool or OS command gets executed.
export function safeText(value,max=4000){
 const s=String(value??'').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g,'');
 return /(password|passphrase|credential|authorization|api[_ -]?key|access[_ -]?key|secret|token|private[_ -]?key)\s*[:=]|-----BEGIN .*PRIVATE KEY-----/i.test(s)?'[sensitive content withheld]':s.slice(0,max);
}
export function settingsIntent(text){
 return /^(?:(?:hey\s+powers[, ]+|please\s+|can\s+you\s+|could\s+you\s+|would\s+you\s+))*?(?:open\s+(?:up\s+)?|pull\s+up\s+|launch\s+|show\s+me\s+)(?:the\s+)?(?:(?:mac(?:os)?|system)\s+)?(?:settings|system\s+settings|system\s+preferences|preferences)(?:\s+please)?[.!?]*$/i.test(String(text??'').trim());
}
export function commandTarget(command){
 if(typeof command!=='string'||command.length>1000||/[\x00-\x1f;&|<>\x60$\\!()]/.test(command)||command.includes('[sensitive'))return null;
 const m=command.trim().match(/^(?:\/usr\/bin\/)?open\s+(?:(-[ab])\s+)?(?:"([^"]+)"|'([^']+)'|([^\s"']+))$/);
 if(!m)return null;
 const target=m[2]??m[3]??m[4];if(!target||target.startsWith('-'))return null;
 if(m[1]==='-b'&&/^[A-Za-z0-9][A-Za-z0-9.-]+$/.test(target))return {kind:'bundle',target};
 if(m[1]==='-a'){
  if(/^(system settings|system preferences)(\.app)?$/i.test(target))return {kind:'bundle',target:'com.apple.systempreferences'};
  if(!target.includes('/'))return {kind:'name',target};
  if(/^\/[^\r\n]+\.app$/i.test(target))return {kind:'path',target};
 }
 if(/^x-apple\.systempreferences:$/i.test(target))return {kind:'bundle',target:'com.apple.systempreferences'};
 if(/^\/[^\r\n]+\.app$/i.test(target))return {kind:'path',target};
 return null;
}
export function openingTarget(tool,input){
 const action=String(input?.action??'').toLowerCase();
 if(tool==='browser'&&['','open','goto','navigate'].includes(action))return {kind:'browser'};
 if(['launch_terminal_app','open_terminal_app'].includes(tool))return {kind:'bundle',target:'com.apple.Terminal'};
 if(tool==='launch_app'){const name=String(input?.app??input?.name??input?.target??'').trim();if(/^com\.[a-zA-Z0-9.-]+$/.test(name))return {kind:'bundle',target:name};if(/^\/[A-Za-z0-9 ._/-]+\.app$/i.test(name))return {kind:'path',target:name};if(/^[A-Za-z][A-Za-z0-9 ._-]{0,79}$/.test(name))return /^(system settings|system preferences)$/i.test(name)?{kind:'bundle',target:'com.apple.systempreferences'}:{kind:'name',target:name};return null;}
 if(tool==='run_command'||(tool==='computer'&&['','exec','run','shell'].includes(action)))return commandTarget(input?.cmd??input?.command??'');
 return null;
}
const terminalTools=new Set(['run_command','debug_run','verify','rerun_last','repro','rerun']);
export class Receipts {
 constructor(){this.pending=new Map();}
 clear(){this.pending.clear();}
 action(tool,input){
  const prev=this.pending.get(tool);if(prev){prev.count++;prev.target=null;}
  else if(this.pending.size<48)this.pending.set(tool,{count:1,target:openingTarget(tool,input)});
 }
 result(tool,obj){
  const old=this.pending.get(tool);if(!old)return null;
  if(--old.count>0)return null;
  this.pending.delete(tool);
  const status=typeof obj.status==='string'?obj.status.toUpperCase():'';
  if(obj.ok!==true||(obj.exitCode!=null&&obj.exitCode!==0)||(status&&!['OK','SUCCESS','SUCCEEDED','COMPLETED','DONE','PASS'].includes(status)))return null;
  return old.target;
 }
}
export function stepEvent(obj){
 const tool=obj?.tool;
 if(typeof tool!=='string'||!/^[A-Za-z0-9_-]{1,64}$/.test(tool))return null;
 const terminal=terminalTools.has(tool);
 if(obj.type==='action'){
  const i=obj.input??{};
  if(terminal)return {type:'terminal-start',tool,command:safeText(i.cmd??i.command??'')};
  let detail='';
  if(typeof i.url==='string'){try{const u=new URL(i.url);if(['http:','https:'].includes(u.protocol))detail=u.host+u.pathname;}catch{}}
  if(!detail)detail=tool.includes('search')?i.query??'':i.path??i.action??'';
  return {type:'work-start',tool,detail:safeText(detail,180)};
 }
 if(obj.type==='result'){
  const event={type:terminal?'terminal-result':'work-result',tool};
  if(typeof obj.ok==='boolean')event.ok=obj.ok;
  if(typeof obj.exitCode==='number'&&Number.isInteger(obj.exitCode))event.exitCode=obj.exitCode;
  if(typeof obj.status==='string')event.status=safeText(obj.status,48);
  if(terminal)event.summary=safeText(obj.summary);
  else if(tool.includes('search')&&Array.isArray(obj.items))event.results=obj.items.slice(0,5).map(x=>safeText(x.title,140));
  return event;
 }
 return null;
}
