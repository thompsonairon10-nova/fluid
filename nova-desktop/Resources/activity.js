/** UI-only activity derived from the authenticated local Powers event bridge.
 * Inspired by OpenUltron's lifecycle-driven orb (d72cdb2b675b); original
 * implementation for the existing particle body, not a second worker.
 * Text reply animation is deliberately NOT called audio/voice activity.
 */
const ACTIVITY_LEVELS=Object.freeze({
 offline:0,idle:0,opening:.18,waiting:.35,working:.85,reply:.58,
 'reply-ready':.36,stopping:.22,failed:.95
});
export class BodyActivity {
 constructor(){this.connected=false;this.phase='idle';this.terminal=false;this.work=0;this.replyAt=-Infinity;this.errorAt=-Infinity;this.stopping=false;}
 on(event,now=0){
  if(!event||typeof event.type!=='string')return;
  switch(event.type){
   case 'connection':this.connected=event.connected===true;break;
   case 'state':this.phase='waiting';this.replyAt=this.errorAt=-Infinity;break;
   case 'work-start':this.work=Math.min(32,this.work+1);break;
   case 'work-result':this.work=Math.max(0,this.work-1);break;
   case 'terminal-start':case 'terminal-started':this.terminal=true;break;
   case 'terminal-result':this.terminal=false;break;
   case 'reset':this.phase='waiting';this.replyAt=-Infinity;break;
   case 'delta':if(typeof event.text==='string'&&event.text.length)this.phase='reply';break;
   case 'final':if(typeof event.text==='string'){this.phase='idle';this.replyAt=now;}break;
   case 'failure':this.phase='idle';this.work=0;this.terminal=false;this.replyAt=-Infinity;if(!this.stopping)this.errorAt=now;break;
   case 'idle':this.phase='idle';this.work=0;this.terminal=false;this.stopping=false;break;
  }
 }
 cancel(){this.stopping=true;this.errorAt=this.replyAt=-Infinity;}
 read(now,{replyMotion=false,opening=false}={}){
  if(this.stopping)return 'stopping';
  if(now-this.errorAt<1700)return 'failed';
  if(this.work>0||this.terminal)return 'working';
  if(opening)return 'opening';
  if(replyMotion||this.phase==='reply')return 'reply';
  if(this.phase==='waiting')return 'waiting';
  if(now-this.replyAt<1300)return 'reply-ready';
  return this.connected?'idle':'offline';
 }
}
export function activityStrength(state){return ACTIVITY_LEVELS[state]??0;}
export function doubleEscape(previous,now){return Number.isFinite(previous)&&now>=previous&&now-previous<=900;}
