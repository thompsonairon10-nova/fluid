// Local picking and elastic point dragging, in the same projection used by
// the renderer. No chat request or OS action is created by the gesture.
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export function selectGrab(positions,lift,pointer,view,weights,{contactRadius=6,grabRadius=42}={}){
 if(!pointer||!view||positions.length!==lift.length*3||weights.length!==lift.length)return 0;
 const {width,height,focal,zoom,yaw,pitch,dockOffset}=view;
 if(![width,height,focal,zoom,yaw,pitch,dockOffset,pointer.x,pointer.y,contactRadius,grabRadius].every(Number.isFinite)||width<=0||height<=0||contactRadius<=0||grabRadius<=contactRadius)return 0;
 const cy=Math.cos(yaw),sy=Math.sin(yaw),cp=Math.cos(pitch),sp=Math.sin(pitch);
 const hit2=contactRadius*contactRadius,grab2=grabRadius*grabRadius;
 let hit=false,count=0;weights.fill(0);
 for(let i=0;i<lift.length;i++){
  const a=i*3,x=positions[a],y=positions[a+1],z=positions[a+2];
  const vx=x*cy-z*sy,vy=-x*sy*sp+y*cp-z*cy*sp,depth=zoom-(x*sy*cp+y*sp+z*cy*cp);
  if(depth<=.1)continue;
  const px=vx*focal*height/width/depth,py=vy*focal/depth+dockOffset*(1-lift[i]);
  const dx=(px-pointer.x)*width*.5,dy=(py-pointer.y)*height*.5,d2=dx*dx+dy*dy;
  if(d2<=hit2)hit=true;
  if(d2<=grab2){const d=Math.sqrt(d2),q=1-clamp((d-contactRadius)/(grabRadius-contactRadius),0,1);weights[i]=q*q*(3-2*q);if(weights[i]>.001)count++;}
 }
 if(!hit){weights.fill(0);return 0;}
 return count;
}
export class ParticleGrab {
 constructor(n){this.weights=new Float32Array(n);this.active=false;this.count=0;this.lastCount=0;this.x=0;this.y=0;this.tx=0;this.ty=0;this.ox=0;this.oy=0;this.peak=0;this.dirty=true;}
 begin(positions,lift,pointer,view,opts){
  const selection=new Float32Array(this.weights.length),count=selectGrab(positions,lift,pointer,view,selection,opts);
  if(!count)return false;
  this.weights.set(selection);this.count=count;this.lastCount=count;this.ox=pointer.x;this.oy=pointer.y;this.x=this.y=this.tx=this.ty=this.peak=0;this.active=true;this.dirty=true;return true;
 }
 move(x,y){
  if(!this.active||![x,y].every(Number.isFinite))return;this.tx=clamp(x-this.ox,-2,2);this.ty=clamp(y-this.oy,-2,2);this.peak=Math.max(this.peak,Math.hypot(this.tx,this.ty));
 }
 release(){this.active=false;this.tx=0;this.ty=0;}
 step(dt){
  if(!Number.isFinite(dt)||dt<=0)return false;
  const oldX=this.x,oldY=this.y,k=1-Math.exp(-Math.min(dt,.1)*(this.active?32:8));
  this.x+=(this.tx-this.x)*k;this.y+=(this.ty-this.y)*k;
  if(!this.active&&this.count&&Math.abs(this.x)+Math.abs(this.y)<.001){this.x=this.y=0;this.count=0;this.weights.fill(0);this.dirty=true;}
  return Math.abs(oldX-this.x)+Math.abs(oldY-this.y)>.00001||this.dirty;
 }
}
