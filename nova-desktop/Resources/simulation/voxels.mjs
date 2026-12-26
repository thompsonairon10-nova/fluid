// Original grid-based solid voxel rendering for formed words and objects.
// A liquid tracer belongs to one cell; one instance per occupied cell avoids
// rendering thousands of overlapping cubes while preserving all tracers.
export function voxelize(input,spacing=.078){
 if(!(input instanceof Float32Array)||input.length%3||!Number.isFinite(spacing)||spacing<.035||spacing>.25)throw Error('Invalid voxel source');
 const points=new Float32Array(input.length),cells=new Map(),leaders=[];
 for(let i=0;i<input.length;i+=3){
  const ix=Math.round(input[i]/spacing),iy=Math.round(input[i+1]/spacing),iz=Math.round(input[i+2]/spacing);
  if(![ix,iy,iz].every(Number.isFinite))throw Error('Non-finite voxel position');
  const key=ix+','+iy+','+iz;
  if(!cells.has(key)){cells.set(key,i/3);leaders.push(i/3);}
  points.set([ix*spacing,iy*spacing,iz*spacing],i);
 }
 return {points,leaders:Uint32Array.from(leaders),spacing};
}
// Explicit seven-row pixel glyphs keep letter holes and inter-letter space
// legible instead of rounding small font strokes into one ambiguous block.
const NOVA_GLYPHS=Object.freeze([
 ['10001','11001','11001','10101','10011','10011','10001'],
 ['01110','10001','10001','10001','10001','10001','01110'],
 ['10001','10001','10001','10001','01010','01010','00100'],
 ['01110','10001','10001','11111','10001','10001','10001']
]);
export function novaVoxelTarget(count,spacing=.082){
 const occupied=[];
 for(let glyph=0;glyph<4;glyph++)for(let row=0;row<7;row++)for(let col=0;col<5;col++){
  if(NOVA_GLYPHS[glyph][row][col]==='1')occupied.push([(glyph*6+col-11)*spacing,(3-row)*spacing,0]);
 }
 if(!Number.isInteger(count)||count<occupied.length)throw Error('Not enough NOVA tracer points');
 const points=new Float32Array(count*3),leaders=Uint32Array.from(occupied.map((_,i)=>i));
 for(let i=0;i<count;i++)points.set(occupied[i%occupied.length],i*3);
 return {points,leaders,spacing};
}
export function voxelForm(id){return id!==2&&id!==18&&id!==31;}
export function cubeMesh(){
 const faces=[
  [[1,0,0],[[.5,-.5,-.5],[.5,.5,-.5],[.5,.5,.5],[.5,-.5,.5]]],
  [[-1,0,0],[[-.5,-.5,.5],[-.5,.5,.5],[-.5,.5,-.5],[-.5,-.5,-.5]]],
  [[0,1,0],[[-.5,.5,-.5],[-.5,.5,.5],[.5,.5,.5],[.5,.5,-.5]]],
  [[0,-1,0],[[-.5,-.5,.5],[-.5,-.5,-.5],[.5,-.5,-.5],[.5,-.5,.5]]],
  [[0,0,1],[[-.5,-.5,.5],[.5,-.5,.5],[.5,.5,.5],[-.5,.5,.5]]],
  [[0,0,-1],[[.5,-.5,-.5],[-.5,-.5,-.5],[-.5,.5,-.5],[.5,.5,-.5]]]
 ];
 const data=[];for(const [normal,corners] of faces)for(const k of [0,1,2,0,2,3])data.push(...corners[k],...normal);
 return new Float32Array(data);
}
const vert=`#version 300 es
precision highp float;
layout(location=0) in vec3 local;
layout(location=1) in vec3 normal;
layout(location=2) in vec3 center;
layout(location=3) in float lifted;
layout(location=4) in float grabbed;
uniform vec3 right,up,forward;
uniform float distance,focal,width,height,dockOffset,size,alpha;
uniform vec2 grabOffset,pointer;
uniform float hoverStrength,hoverRadius,hoverMotion;
out vec3 nrm;out float col;out float lit;out float hot;out float depth;
void main(){
 // Slightly rotated actual cube faces reveal depth even in the frontal logo.
 float c=.9659258,s=.258819;
 mat3 turn=mat3(c,0.,-s,0.,1.,0.,s,0.,c);
 vec3 world=center+turn*local*size;
 vec3 view=vec3(dot(world,right),dot(world,up),dot(world,forward)-distance);
 float z=-view.z;float near=.1,far=20.;
 gl_Position=vec4(view.x*focal*height/width,view.y*focal,(far+near)/(near-far)*view.z+2.*far*near/(near-far),z);
 gl_Position.y+=dockOffset*(1.-lifted)*gl_Position.w;
 vec3 cv=vec3(dot(center,right),dot(center,up),dot(center,forward)-distance);
 vec2 cp=vec2(cv.x*focal*height/width,cv.y*focal)/(-cv.z);cp.y+=dockOffset*(1.-lifted);
 vec2 aspect=vec2(width/height,1.);
 vec2 diff=(cp-pointer)*aspect;float d=length(diff);
 float react=hoverStrength*(1.-smoothstep(0.,hoverRadius,d));
 gl_Position.xy+=(normalize(diff+vec2(.00001))*react*.010/aspect)*gl_Position.w*hoverMotion;
 gl_Position.xy+=grabOffset*grabbed*gl_Position.w;
 vec3 wn=turn*normal; nrm=normalize(vec3(dot(wn,right),dot(wn,up),dot(wn,forward)));
 col=clamp(.5+center.x*.49+center.y*.32,0.,1.);
 lit=.80+.20*sin(center.x*29.+center.y*15.+center.z*44.);
 hot=max(react,grabbed);depth=clamp(.85+center.z*.15,.62,1.);
}`;
const frag=`#version 300 es
precision highp float;
in vec3 nrm;in float col;in float lit;in float hot;in float depth;
uniform vec3 colorA,colorB,colorC,activityTint;uniform float activityAmount,alpha;
out vec4 color;
void main(){
 vec3 base=col<.5?mix(colorA,colorB,col*2.):mix(colorB,colorC,(col-.5)*2.);
 base=mix(base,activityTint,activityAmount*.43);
 float diffuse=max(0.,dot(normalize(nrm),normalize(vec3(-.55,.8,.75))));
 float edgeLight=pow(max(0.,dot(normalize(nrm),normalize(vec3(-.45,.65,1.)))),10.);
 vec3 material=base*(.42+.94*diffuse)*lit*depth+vec3(.92,.86,.74)*edgeLight*.42;
 material=mix(material,vec3(.85,.98,1.),hot*.20);
 color=vec4(material,alpha);
}`;
function compile(gl,v,f){
 const shaders=[v,f].map((s,i)=>{const h=gl.createShader(i?gl.FRAGMENT_SHADER:gl.VERTEX_SHADER);gl.shaderSource(h,s);gl.compileShader(h);if(!gl.getShaderParameter(h,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(h));return h;});
 const p=gl.createProgram();for(const h of shaders)gl.attachShader(p,h);gl.linkProgram(p);for(const h of shaders)gl.deleteShader(h);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));return p;
}
export class VoxelRenderer{
 constructor(gl,max){
  this.gl=gl;this.p=compile(gl,vert,frag);this.vao=gl.createVertexArray();this.mesh=gl.createBuffer();this.instances=gl.createBuffer();this.data=new Float32Array(max*5);
  gl.bindVertexArray(this.vao);gl.bindBuffer(gl.ARRAY_BUFFER,this.mesh);gl.bufferData(gl.ARRAY_BUFFER,cubeMesh(),gl.STATIC_DRAW);
  for(const [loc,stride] of [[0,0],[1,12]]){gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,3,gl.FLOAT,false,24,stride);}
  gl.bindBuffer(gl.ARRAY_BUFFER,this.instances);gl.bufferData(gl.ARRAY_BUFFER,this.data.byteLength,gl.DYNAMIC_DRAW);
  for(const [loc,size,off] of [[2,3,0],[3,1,12],[4,1,16]]){gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,size,gl.FLOAT,false,20,off);gl.vertexAttribDivisor(loc,1);}
  this.u=Object.fromEntries(['right','up','forward','distance','focal','width','height','dockOffset','size','alpha','grabOffset','pointer','hoverStrength','hoverRadius','hoverMotion','colorA','colorB','colorC','activityTint','activityAmount'].map(k=>[k,gl.getUniformLocation(this.p,k)]));
 }
 draw(voxels,positions,lift,weights,view,style){
  if(!voxels||style.alpha<.005)return;
  const gl=this.gl,u=this.u,n=voxels.leaders.length;
  for(let j=0;j<n;j++){const i=voxels.leaders[j],a=i*3,off=j*5;this.data[off]=positions[a];this.data[off+1]=positions[a+1];this.data[off+2]=positions[a+2];this.data[off+3]=lift[i];this.data[off+4]=weights[i];}
  gl.useProgram(this.p);gl.bindVertexArray(this.vao);gl.bindBuffer(gl.ARRAY_BUFFER,this.instances);gl.bufferSubData(gl.ARRAY_BUFFER,0,this.data,0,n*5);
  const {yaw,pitch,zoom,focal,width,height,dockOffset}=view,cy=Math.cos(yaw),sy=Math.sin(yaw),cp=Math.cos(pitch),sp=Math.sin(pitch);
  gl.uniform3f(u.right,cy,0,-sy);gl.uniform3f(u.up,-sy*sp,cp,-cy*sp);gl.uniform3f(u.forward,sy*cp,sp,cy*cp);
  for(const [k,v] of Object.entries({distance:zoom,focal,width,height,dockOffset,size:voxels.spacing*.88,alpha:style.alpha,hoverStrength:style.hover.strength,hoverRadius:style.hoverRadius,hoverMotion:style.motion,activityAmount:style.activityAmount}))gl.uniform1f(u[k],v);
  gl.uniform2f(u.grabOffset,style.grab.x,style.grab.y);gl.uniform2f(u.pointer,style.hover.x,style.hover.y);
  gl.uniform3fv(u.colorA,style.hues[0]);gl.uniform3fv(u.colorB,style.hues[1]);gl.uniform3fv(u.colorC,style.hues[2]);gl.uniform3fv(u.activityTint,style.activityTint);
  gl.drawArraysInstanced(gl.TRIANGLES,0,36,n);
 }
 dispose(){const gl=this.gl;gl.deleteVertexArray(this.vao);gl.deleteBuffer(this.mesh);gl.deleteBuffer(this.instances);gl.deleteProgram(this.p);}
}
