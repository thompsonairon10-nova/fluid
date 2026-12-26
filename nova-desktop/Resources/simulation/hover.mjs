// Local pointer contact: no model request, cursor telemetry, or file writes.
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export function pointerToNDC(x,y,rect){
 if(!rect||![x,y,rect.left,rect.top,rect.width,rect.height].every(Number.isFinite)||rect.width<=0||rect.height<=0)return null;
 const u=(x-rect.left)/rect.width,v=(y-rect.top)/rect.height;
 return u>=0&&u<=1&&v>=0&&v<=1?{x:u*2-1,y:1-v*2}:null;
}
// Reproduce the visible point projection in CSS-pixel space. Unlike testing
// the word's bounding box, this will never activate inside an empty letter
// hole or alongside a shape. A small tolerance covers a point sprite edge.
export function particleContact(positions,lift,pointer,view,radius=5){
 if(!pointer||!view||positions.length!==lift.length*3||!Number.isFinite(radius)||radius<=0)return false;
 const {width,height,focal,zoom,yaw,pitch,dockOffset}=view;
 if(![width,height,focal,zoom,yaw,pitch,dockOffset,pointer.x,pointer.y].every(Number.isFinite)||width<=0||height<=0)return false;
 const cy=Math.cos(yaw),sy=Math.sin(yaw),cp=Math.cos(pitch),sp=Math.sin(pitch),r2=radius*radius;
 for(let i=0;i<lift.length;i++){
  const a=i*3,x=positions[a],y=positions[a+1],z=positions[a+2];
  const vx=x*cy-z*sy,vy=-x*sy*sp+y*cp-z*cy*sp,depth=zoom-(x*sy*cp+y*sp+z*cy*cp);
  if(depth<=.1)continue;
  const px=vx*focal*height/width/depth,py=vy*focal/depth+dockOffset*(1-lift[i]);
  const dx=(px-pointer.x)*width*.5,dy=(py-pointer.y)*height*.5;
  if(dx*dx+dy*dy<=r2)return true;
 }
 return false;
}
export class HoverReaction {
 constructor(){this.x=0;this.y=0;this.tx=0;this.ty=0;this.strength=0;this.active=false;this.tracking=false;}
 move(x,y,rect,pointerType='mouse'){
  if(pointerType==='touch')return false;
  const p=pointerToNDC(x,y,rect);if(!p){this.leave();return false;}
  if(!this.tracking&&this.strength<.02){this.x=p.x;this.y=p.y;}
  this.tx=p.x;this.ty=p.y;this.tracking=true;return true;
 }
 contact(hit){this.active=this.tracking&&!!hit;}
 leave(){this.tracking=false;this.active=false;}
 update(dt){
  if(!Number.isFinite(dt)||dt<=0)return false;dt=clamp(dt,0,.1);
  const old=this.strength,dx=this.x,dy=this.y,a=1-Math.exp(-dt*28),b=1-Math.exp(-dt*(this.active?20:12));
  this.x+=(this.tx-this.x)*a;this.y+=(this.ty-this.y)*a;
  this.strength+=((this.active?1:0)-this.strength)*b;
  if(!this.active&&this.strength<.001)this.strength=0;
  return Math.abs(old-this.strength)>.00001||Math.abs(dx-this.x)+Math.abs(dy-this.y)>.00001;
 }
}
