// Only actual in-session tool receipts may initiate an opening morph.
// Never parse chat text, assistant claims, search results or arbitrary scripts.
import {SHAPES} from './shapes.js';
const appForm=name=>{
 const n=String(name??'').trim().split('/').pop().toLowerCase().replace(/\.app$/,'');
 if(/^(google chrome|chrome|com\.google\.chrome)$/.test(n))return 'chrome';
 if(/^(calculator|com\.apple\.calculator)$/.test(n))return 'calculator';
 if(/^(finder|com\.apple\.finder)$/.test(n))return 'folder';
 if(/^(safari|firefox|brave browser|microsoft edge|chromium|com\.apple\.safari)$/.test(n))return 'browser';
 if(/^(terminal|iterm|iterm2|com\.apple\.terminal|opencode|codex|hermes)$/.test(n))return 'terminal';
 if(/^(mail|com\.apple\.mail)$/.test(n))return 'mail';
 if(/^(music|spotify|com\.apple\.music)$/.test(n))return 'music';
 if(/^(photo booth|camera|photos|com\.apple\.photo[s]?)$/.test(n))return 'camera';
 if(/^(calendar|ical|com\.apple\.ical)$/.test(n))return 'calendar';
 if(/^(textedit|pages|preview|notes|com\.apple\.textedit)$/.test(n))return 'document';
 return n?'app':null;
};
function openedPath(value){
 const s=String(value??'');
 if(/^https?:\/\//i.test(s))return 'browser';
 if(s.endsWith('/')||s==='.'||s==='..')return 'folder';
 if(/\.app$/i.test(s))return appForm(s.split('/').pop());
 if(/\.(pdf|docx?|txt|md|rtf|pages|json|csv|xlsx?|pptx?)$/i.test(s))return 'document';
 if(/\.(mp3|wav|m4a|flac|aac)$/i.test(s))return 'music';
 if(/\.(png|jpe?g|heic|webp|gif|tiff)$/i.test(s))return 'camera';
 // No filesystem inference for extensionless paths.
 return s?'app':null;
}
// Accept only a small single-command grammar, never evaluate shell syntax.
function simpleOpen(command){
 if(typeof command!=='string'||command.length>1000||/[\x00-\x1f;&|<>\x60$\\!()]/.test(command))return null;
 const m=command.trim().match(/^(?:\/usr\/bin\/)?open\s+(-[ab]\s+)?(?:"([^"]+)"|'([^']+)'|([^\s"']+))$/);
 if(!m)return null;
 const target=m[2]??m[3]??m[4];
 if(!target||target.startsWith('-')||target.includes('[sensitive'))return null;
 return m[1]?appForm(target):openedPath(target);
}
export function classifyOpening(event){
 const tool=event?.tool,action=typeof event?.operation==='string'?event.operation.toLowerCase():'';
 if(tool==='browser'&&['','open','goto','navigate'].includes(action))return 'browser';
 if(['launch_terminal_app','launch_app','open_terminal_app'].includes(tool))return 'terminal';
 if(tool==='run_command')return simpleOpen(event.command);
 if(tool==='computer'){
  if(['exec','run','shell',''].includes(action))return simpleOpen(event.command);
  if(['open','open-url'].includes(action)&&event.hasURL===true)return 'browser';
  if(action==='start')return openedPath(event.target);
 }
 return null;
}
export class OpeningMorph{
 constructor(){this.reset();}
 reset(){this.pending=new Map();this.current=null;this.until=null;}
 action(event){
  if(typeof event?.tool!=='string'||event.tool.length>64)return;
  // Concurrent same-tool receipts lack a reliable call ID: suppress ambiguity.
  const old=this.pending.get(event.tool);
  if(old){old.count++;old.form=null;return;}
  if(this.pending.size>=32)return;
  this.pending.set(event.tool,{count:1,form:classifyOpening(event)});
 }
 result(event){
  const pending=this.pending.get(event?.tool);if(!pending)return null;
  if(--pending.count>0)return null;
  this.pending.delete(event.tool);
  const status=typeof event.status==='string'?event.status.toUpperCase():'';
  if(!pending.form||event.ok!==true||event.exitCode!=null&&event.exitCode!==0||
     status&&!['OK','SUCCESS','SUCCEEDED','COMPLETED','DONE','PASS'].includes(status))return null;
  this.current=pending.form;this.until=null;
  return this.current;
 }
 choose(now,busy){
  if(!this.current)return null;
  if(!busy&&this.until!==null&&now>=this.until){this.current=null;return null;}
  return SHAPES[this.current];
 }
 // A slow GPU may compile the first preset after the task has already ended.
 // Count the display window from its first fully rendered frame, not the receipt.
 presented(now){if(this.current&&this.until===null)this.until=now+1800;}
 finish(){this.pending.clear();}
}
