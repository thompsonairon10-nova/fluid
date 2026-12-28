// Visual planning for a narrow, explicit open-app request. This module does
// not execute anything: the already authenticated Powers runtime owns the
// user's original real application action and receipt.
const APPS=Object.freeze({
 settings:{name:'System Settings',form:32,kind:'settings'},
 'system settings':{name:'System Settings',form:32,kind:'settings'},
 'system preferences':{name:'System Settings',form:32,kind:'settings'},
 preferences:{name:'System Settings',form:32,kind:'settings'},
 'mac settings':{name:'System Settings',form:32,kind:'settings'},
 'macos settings':{name:'System Settings',form:32,kind:'settings'},
 'mac system settings':{name:'System Settings',form:32,kind:'settings'},
 'macos system settings':{name:'System Settings',form:32,kind:'settings'},
 browser:{name:'web browser',form:20,kind:'browser'},
 'web browser':{name:'web browser',form:20,kind:'browser'},
 chrome:{name:'Google Chrome',form:19,kind:'browser'},
 'google chrome':{name:'Google Chrome',form:19,kind:'browser'},
 safari:{name:'Safari',form:20,kind:'browser'},
 firefox:{name:'Firefox',form:20,kind:'browser'},
 brave:{name:'Brave Browser',form:20,kind:'browser'},
 edge:{name:'Microsoft Edge',form:20,kind:'browser'},
 calculator:{name:'Calculator',form:22,kind:'native'},
 treminal:{name:'Terminal',form:24,kind:'native'},
 terminal:{name:'Terminal',form:24,kind:'native'},
 finder:{name:'Finder',form:21,kind:'native'},
 mail:{name:'Mail',form:26,kind:'native'},
 calendar:{name:'Calendar',form:29,kind:'native'},
 notes:{name:'Notes',form:23,kind:'native'},
 music:{name:'Music',form:27,kind:'native'},
 photos:{name:'Photos',form:28,kind:'native'}
});
export function isTaskRequest(text){
 const value=String(text??'').trim().replace(/^(?:hey\s+)?(?:powers|nova)[, ]+/i,'').replace(/^(?:(?:please|can you|could you|would you|will you|go ahead and|i need you to|i want you to|help me)\s+)+/i,'');
 const localDataIntent=/\b(?:what(?:'s| is)\s+(?:on|in)\s+(?:my\s+)?(?:mac(?:os)?|computer|desktop|documents|downloads|screen|current window)|(?:access|list|show|read|find|search|check|summari[sz]e)\b.{0,100}\b(?:data|files?|folders?|documents?|downloads?|desktop|applications?|apps?|repositories|repos|current window|screen|disk|drive|storage|mac(?:os)?|computer)|\b(?:on|from|in)\s+my\s+mac(?:os)?\b)/i.test(value);
 return urlOpenIntent(value)!==null||localDataIntent||/^(?:please\s+)?(?:build|create|implement|fix|repair|open(?:\s+up)?|launch|pull\s+up|click|tap|type|scroll|inspect|read|run|execute|check|find|search|install|start|stop|restart|delete|remove|write|edit|update)\s+/i.test(value);
}
export function launchIntent(text){
 const s=String(text??'').trim().toLowerCase().replace(/^(?:hey )?(?:powers|nova)[, ]+/,'').replace(/\s+/g,' ').replace(/[.!?]+$/,'');
 const m=s.match(/^(?:(?:hey powers[, ]+|please +|can you +|could you +|would you +))*(?:open(?: up)?|pull up|launch|show me) +(?:the +)?(.+?)(?: app)?(?: please)?$/);
 if(!m||!Object.hasOwn(APPS,m[1]))return null;
 return {...APPS[m[1]]};
}
export function appOpenIntent(text){
 const known=launchIntent(text);
 if(known)return known;
 const raw=String(text??'').trim().replace(/^(?:hey\s+)?(?:powers|nova)[, ]+/i,'');
 const match=raw.match(/^(?:(?:please|can you|could you|would you)\s+)*(?:open(?:\s+up)?|pull\s+up|launch)\s+(?:the\s+)?(.+?)(?:\s+please)?[.!?]*$/i);
 if(!match)return null;
 const name=match[1].trim().replace(/\s+app$/i,'').trim();
 if(!name||name.length>240||/[\u0000-\u001f;&|<>`$!]/.test(name)||/^https?:\/\//i.test(name)||/^www\./i.test(name)||/^[^/\s]+\.(?:com|net|org|io|dev|edu|gov|ai|co|uk)(?:\/|$)/i.test(name)||/\b(?:website|web\s+site|url|link)\b/i.test(name))return null;
 if(name.includes('/')&&!/^\/.*\.app$/i.test(name))return null;
 return {name,form:null,kind:'native'};
}
export function urlOpenIntent(text){
 const raw=String(text??'').trim().replace(/^(?:hey\s+)?(?:powers|nova)[, ]+/i,'');
 const match=raw.match(/^(?:(?:please|can you|could you|would you)\s+)*(?:open(?:\s+up)?|go\s+to|visit|navigate\s+to|browse\s+to)\s+(?:(?:the\s+)?browser\s+to\s+)?(.+?)(?:\s+in\s+(?:my\s+)?browser)?\s*[.!?]*$/i);
 if(!match)return null;
 let target=match[1].trim().replace(/\s+in\s+(?:the\s+|my\s+)?isolated\s+browser(?:\s+and\s+show\s+me\s+the\s+page)?$/i,'');
 const sites={youtube:'https://www.youtube.com/',google:'https://www.google.com/',github:'https://github.com/'};
 if(sites[target.toLowerCase()])return {url:sites[target.toLowerCase()]};
 if(/^www\./i.test(target)||!/^https?:\/\//i.test(target))target=`https://${target}`;
 try{
  const url=new URL(target);
  if(!['http:','https:'].includes(url.protocol)||!url.hostname||(!url.hostname.includes('.')&&url.hostname!=='localhost')||url.username||url.password||target.length>2048)return null;
  return {url:url.toString()};
 }catch{return null;}
}
// Presentation must occur before dispatch, not only a timer. A cancelled
// prelude returns null forever; a delivered one can never emit twice.
export class LaunchPrelude {
 constructor(text,intent,{hold=280}={}){this.text=text;this.intent=intent;this.hold=hold;this.centerSince=null;this.finished=false;}
 observe(now,centered,rendered){
  if(this.finished||!centered||!rendered){if(!this.finished)this.centerSince=null;return null;}
  if(this.centerSince===null)this.centerSince=now;
  if(now-this.centerSince<this.hold)return null;
  this.finished=true;return this.text;
 }
 cancel(){this.finished=true;}
}
export function realAppPrompt(intent,original){
 if(!intent)return original;
 if(intent.kind==='settings')return 'Open the real macOS System Settings app (System Preferences on older macOS) on this Mac using your existing permitted tool. Open only; do not change any setting. Report the actual tool result.';
 if(intent.kind==='browser'){
  const name=intent.name==='web browser'?'the default local macOS web browser (Safari if the default app is not known)':intent.name;
  return 'Open '+name+' as a real, usable native application window on this Mac using your existing permitted local app-opening tool. Use an actual local application launch, not a headless browser, screenshot, or remote browser. Open only; do not navigate to a website or change settings. Report the actual tool result.';
 }
 return 'Open the real local macOS '+intent.name+' application on this Mac using your existing permitted app-opening tool. Open only; do not modify files or settings. Report the actual tool result.';
}
