// Separate presentation state from tool execution. The cube rises first,
// transforms only when centered, reforms at center, then lowers.
export class BodyDock {
 constructor({rise=1500,reform=2370,lower=120}={}){
  this.rise=rise;this.reform=reform;this.lower=lower;this.phase='docked';this.since=0;
 }
 advance(now,wantsCenter,reduced=false){
  const elapsed=Math.max(0,now-this.since),enter=phase=>{this.phase=phase;this.since=now;};
  if(reduced){enter(wantsCenter?'centered':'docked');}
  else switch(this.phase){
   case 'docked':if(wantsCenter)enter('rising');break;
   case 'rising':if(elapsed>=this.rise)enter(wantsCenter?'centered':'reforming');break;
   case 'centered':if(!wantsCenter)enter('reforming');break;
   case 'reforming':if(wantsCenter)enter('centered');else if(elapsed>=this.reform)enter('lowering');break;
   case 'lowering':if(wantsCenter)enter('rising');else if(elapsed>=this.lower)enter('docked');break;
  }
  return {phase:this.phase,docked:this.phase==='docked'||this.phase==='lowering',canTransform:this.phase==='centered'};
 }
}
export function homeCommand(text){return /^(?:return home|go home|dock|dock powers|back to cube|reset body|reset shape)[.!?]?$/i.test(String(text??'').trim());}

// Startup is a presentation-only state. The three seconds start on the first
// visible animation frame, not when the module loads or the OS starts.
export class StartupHome {
 constructor(delay=3000){this.delay=delay;this.visibleElapsed=0;this.last=null;this.mode='nova';this.automatic=true;}
 advance(now){
  if(this.automatic&&Number.isFinite(now)){
   if(this.last!==null)this.visibleElapsed+=Math.max(0,now-this.last);
   this.last=now;
   if(this.visibleElapsed>=this.delay){this.mode='fluid';this.automatic=false;}
  }
  return this.mode;
 }
 suspend(){this.last=null;}
 choose(mode){if(!['nova','fluid'].includes(mode))throw Error('Unsupported home mode');this.mode=mode;this.automatic=false;return this.mode;}
}
