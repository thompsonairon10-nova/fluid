/** Camera and frame-budget primitives, independent of DOM and WebGL. */
const TAU=Math.PI*2;
export function wrapAngle(value){return ((value+Math.PI)%TAU+TAU)%TAU-Math.PI;}
export function dragOrbit(view,dx,dy,sensitivity=.008){
 return {yaw:wrapAngle(view.yaw+dx*sensitivity),pitch:Math.max(-.9,Math.min(.9,view.pitch+dy*sensitivity))};
}
export function easeOrbit(current,target,weight){
 const a=Math.max(0,Math.min(1,weight));return {yaw:wrapAngle(current.yaw+wrapAngle(target.yaw-current.yaw)*a),pitch:current.pitch+(target.pitch-current.pitch)*a};
}
export class FrameQuality{
 constructor({initial=.86,min=.50,max=1}={}){this.scale=initial;this.min=min;this.max=max;this.frames=[];}
 record(ms){
  if(!Number.isFinite(ms)||ms<=0)return this.scale;
  if(ms>1000){this.frames.length=0;this.scale=Math.max(this.min,this.scale*.70);return this.scale;}
  this.frames.push(ms);if(this.frames.length<18)return this.scale;
  const average=this.frames.reduce((a,b)=>a+b,0)/this.frames.length;
  this.frames.length=0;
  // Reduce resolution when frame cadence repeatedly exceeds the 30 FPS budget.
  if(average>62)this.scale=Math.max(this.min,this.scale*.86);
  else if(average<42)this.scale=Math.min(this.max,this.scale+.045);
  return this.scale;
 }
}
