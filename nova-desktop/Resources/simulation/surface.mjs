import {ParticleFluid} from './particles.mjs';

const header='#version 300 es\nprecision highp float;\n';
const particleVertex=header+`
 layout(location=0) in vec3 position;
 uniform vec3 right,up,forward;
 uniform float distance,focal,radius,width,height;
 out float eyeDepth;
 void main(){
  vec3 view=vec3(dot(position,right),dot(position,up),dot(position,forward)-distance);
  eyeDepth=-view.z;
  float near=.1,far=20.;
  gl_Position=vec4(view.x*focal*height/width,view.y*focal,(far+near)/(near-far)*view.z+(2.*far*near)/(near-far),-view.z);
  gl_PointSize=height*focal*radius/max(eyeDepth,.2);
 }`;
const particleFragment=header+`
 in float eyeDepth; uniform float radius; uniform int mode;
 out vec4 color;
 void main(){
  vec2 p=gl_PointCoord*2.-1.;float rr=dot(p,p);if(rr>=1.)discard;
  float chord=sqrt(1.-rr)*radius, d=eyeDepth-chord;
  if(mode==0){float near=.1,far=20.;gl_FragDepth=.5*((far+near)/(far-near)-2.*far*near/((far-near)*d))+.5;color=vec4(d,0.,0.,1.);}
  else{color=vec4(2.*chord,0.,0.,1.);}
 }`;
const quadVertex=header+`
 out vec2 uv;
 void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);uv=p*.5;gl_Position=vec4(p-1.,0.,1.);}`;
// Fullscreen triangle positions require UV range 0..2 at the oversized edges.
const fullVertex=quadVertex.replace('uv=p*.5;gl_Position=vec4(p-1.', 'uv=p;gl_Position=vec4(p*2.-1.');
const filterFragment=header+`
 in vec2 uv;uniform sampler2D image;uniform vec2 stride;uniform float range;
 out vec4 color;
 void main(){
  float center=texture(image,uv).r;if(center<=0.){color=vec4(0.);return;}
  float sum=0.,weight=0.;
  for(int k=-7;k<=7;k++){
   float val=texture(image,uv+stride*float(k)).r;
   float f=float(k);float diff=val-center;
   float w=exp(-f*f/23.-diff*diff/range);
   if(val>0.){sum+=val*w;weight+=w;}
  }
  color=vec4(sum/max(weight,.00001),0.,0.,1.);
 }`;
const surfaceFragment=header+`
 in vec2 uv;uniform sampler2D depthTex,thicknessTex;
 uniform vec2 pixel;uniform float focal,aspect;
 out vec4 color;
 vec3 point(vec2 q,float d){return vec3((q*2.-1.)*vec2(aspect,1.)*d/focal,-d);}
 float depth(vec2 q){return texture(depthTex,q).r;}
 float card(vec3 d,vec3 at,vec3 right,float a,float b){
  vec3 up=normalize(cross(at,right));float z=dot(d,at);
  if(z<=0.)return 0.;
  vec2 q=vec2(dot(d,right),dot(d,up))/z;
  return (1.-smoothstep(a*.68,a,abs(q.x)))*(1.-smoothstep(b*.68,b,abs(q.y)));
 }
 vec3 studio(vec3 d){
  vec3 p=vec3(.008,.012,.017);
  vec3 at=normalize(vec3(-.7,.75,1.));vec3 right=normalize(cross(vec3(0.,1.,0.),at));
  p+=vec3(3.0,3.2,3.3)*card(d,at,right,.23,.65);
  at=normalize(vec3(.85,.2,1.));right=normalize(cross(vec3(0.,1.,0.),at));
  p+=vec3(2.4,2.65,2.8)*card(d,at,right,.16,.55);
  at=normalize(vec3(.2,.95,-.7));right=normalize(cross(vec3(0.,1.,0.),at));
  p+=vec3(2.0,2.1,2.1)*card(d,at,right,.65,.22);
  at=normalize(vec3(-.6,-.1,-1.));right=normalize(cross(vec3(0.,1.,0.),at));
  p+=vec3(.9,1.12,1.24)*card(d,at,right,.48,.65);
  at=normalize(vec3(.9,-.6,-.6));right=normalize(cross(vec3(0.,1.,0.),at));
  p+=vec3(.6,.8,.9)*card(d,at,right,.45,.8);
  return p;
 }
 void main(){
  float z=depth(uv);if(z<=0.){color=vec4(0.,0.,0.,1.);return;}
  float a=depth(uv-vec2(pixel.x,0.)),b=depth(uv+vec2(pixel.x,0.));
  float c=depth(uv-vec2(0.,pixel.y)),d=depth(uv+vec2(0.,pixel.y));
  vec3 p=point(uv,z),dx,dy;
  if(a<=0.||(b>0.&&abs(b-z)<abs(a-z)))dx=point(uv+vec2(pixel.x,0.),b>0.?b:z)-p;
  else dx=p-point(uv-vec2(pixel.x,0.),a);
  if(c<=0.||(d>0.&&abs(d-z)<abs(c-z)))dy=point(uv+vec2(0.,pixel.y),d>0.?d:z)-p;
  else dy=p-point(uv-vec2(0.,pixel.y),c);
  vec3 n=normalize(cross(dx,dy)),v=normalize(-p);if(dot(n,v)<0.)n=-n;
  float thick=texture(thicknessTex,uv).r;
  float fresnel=.0204+.9796*pow(1.-clamp(dot(n,v),0.,1.),5.);
  vec3 reflected=studio(reflect(-v,n));
  // Thin-volume optical approximation. Thickness is the additive particle
  // chord estimate, not an exact path-traced exit intersection.
  vec3 ray=normalize(refract(-v,n,1./1.333)+n*.13);
  vec3 transmitted=studio(ray)*.62*exp(-vec3(.075,.025,.014)*thick);
  vec3 col=mix(transmitted,reflected,fresnel);
  col+=vec3(.010,.016,.020)*(1.-exp(-thick*.35));
  col=col/(1.+col);col=pow(col,vec3(1./2.2));
  float coverage=smoothstep(.006,.055,thick);color=vec4(col*coverage,1.);
 }`;

function program(gl,vs,fs){
 const compile=(type,source)=>{const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)){const e=gl.getShaderInfoLog(s);gl.deleteShader(s);throw Error(e);}return s;};
 const v=compile(gl.VERTEX_SHADER,vs),f=compile(gl.FRAGMENT_SHADER,fs),p=gl.createProgram();gl.attachShader(p,v);gl.attachShader(p,f);gl.linkProgram(p);gl.deleteShader(v);gl.deleteShader(f);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));return p;
}
function uniform(gl,p,name,...values){const l=gl.getUniformLocation(p,name);if(values.length===1)gl.uniform1f(l,values[0]);else if(values.length===2)gl.uniform2f(l,...values);else if(values.length===3)gl.uniform3f(l,...values);}
function int(gl,p,name,value){gl.uniform1i(gl.getUniformLocation(p,name),value);}
function target(gl,w,h,withDepth=false,fullPrecision=false){
 const texture=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,texture);gl.texImage2D(gl.TEXTURE_2D,0,fullPrecision?gl.RGBA32F:gl.RGBA16F,w,h,0,gl.RGBA,fullPrecision?gl.FLOAT:gl.HALF_FLOAT,null);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
 const fb=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,texture,0);
 let buffer=null;if(withDepth){buffer=gl.createRenderbuffer();gl.bindRenderbuffer(gl.RENDERBUFFER,buffer);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT24,w,h);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,buffer);}
 if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE){gl.deleteFramebuffer(fb);gl.deleteTexture(texture);if(buffer)gl.deleteRenderbuffer(buffer);throw Error('Float render target incomplete');}
 return {texture,fb,dispose(){gl.deleteTexture(texture);gl.deleteFramebuffer(fb);if(buffer)gl.deleteRenderbuffer(buffer);}};
}
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export function createParticleWater(canvas,{onFrame=()=>{}}={}){
 const gl=canvas.getContext('webgl2',{alpha:false,antialias:true,powerPreference:'high-performance'});
 if(!gl||!gl.getExtension('EXT_color_buffer_float'))throw Error('WebGL2 floating-point fluid surfaces not supported');
 const particles=new ParticleFluid({spacing:.118,iterations:2});
 const points=program(gl,particleVertex,particleFragment),filter=program(gl,fullVertex,filterFragment),surface=program(gl,fullVertex,surfaceFragment);
 const vao=gl.createVertexArray(),array=gl.createBuffer(),quad=gl.createVertexArray();
 gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,array);gl.bufferData(gl.ARRAY_BUFFER,particles.p,gl.DYNAMIC_DRAW);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,3,gl.FLOAT,false,0,0);
 let buffers=[],w=0,h=0,outW=0,outH=0,enabled=true,paused=matchMedia('(prefers-reduced-motion: reduce)').matches,disposed=false,raf=0,last=0,dirty=true,drag=null,speed=1;
 let yaw=.1,pitch=.10,zoom=4.4,steps=0;
 const focal=1/Math.tan(27*Math.PI/360),radius=particles.spacing*.99;
 function bind(tex,index,name,p){gl.activeTexture(gl.TEXTURE0+index);gl.bindTexture(gl.TEXTURE_2D,tex);int(gl,p,name,index);}
 function render(){
  const cw=Math.max(1,canvas.clientWidth),ch=Math.max(1,canvas.clientHeight),s=Math.min(devicePixelRatio||1,800/Math.max(cw,ch)),nw=Math.max(1,Math.round(cw*s)),nh=Math.max(1,Math.round(ch*s));
  if(nw!==outW||nh!==outH){outW=nw;outH=nh;canvas.width=nw;canvas.height=nh;const q=Math.min(1,520/Math.max(nw,nh));w=Math.max(1,Math.round(nw*q));h=Math.max(1,Math.round(nh*q));buffers.forEach(b=>b.dispose());buffers=[target(gl,w,h,true,true),target(gl,w,h),target(gl,w,h,false,true),target(gl,w,h,false,true)];}
  const [depth,thick,blurA,blurB]=buffers;
  gl.viewport(0,0,w,h);gl.useProgram(points);gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,array);gl.bufferSubData(gl.ARRAY_BUFFER,0,particles.p);
  const right=[Math.cos(yaw),0.,-Math.sin(yaw)],forward=[Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)],up=[-Math.sin(yaw)*Math.sin(pitch),Math.cos(pitch),-Math.cos(yaw)*Math.sin(pitch)];
  uniform(gl,points,'right',...right);uniform(gl,points,'up',...up);uniform(gl,points,'forward',...forward);uniform(gl,points,'distance',zoom);uniform(gl,points,'focal',focal);uniform(gl,points,'radius',radius);uniform(gl,points,'width',w);uniform(gl,points,'height',h);
  gl.bindFramebuffer(gl.FRAMEBUFFER,depth.fb);gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.disable(gl.BLEND);gl.clearColor(0,0,0,0);gl.clearDepth(1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);int(gl,points,'mode',0);gl.drawArrays(gl.POINTS,0,particles.count);
  gl.bindFramebuffer(gl.FRAMEBUFFER,thick.fb);gl.disable(gl.DEPTH_TEST);gl.clear(gl.COLOR_BUFFER_BIT);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE);int(gl,points,'mode',1);gl.drawArrays(gl.POINTS,0,particles.count);gl.disable(gl.BLEND);
  gl.useProgram(filter);gl.bindVertexArray(quad);uniform(gl,filter,'range',.018);
  for(let pass=0;pass<4;pass++){
   const dst=pass%2===0?blurA:blurB,src=pass===0?depth:pass%2===0?blurB:blurA;gl.bindFramebuffer(gl.FRAMEBUFFER,dst.fb);bind(src.texture,0,'image',filter);uniform(gl,filter,'stride',pass%2===0?1/w:0,pass%2===0?0:1/h);gl.drawArrays(gl.TRIANGLES,0,3);
  }
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,outW,outH);gl.useProgram(surface);bind(blurB.texture,0,'depthTex',surface);bind(thick.texture,1,'thicknessTex',surface);uniform(gl,surface,'pixel',1/w,1/h);uniform(gl,surface,'aspect',w/h);uniform(gl,surface,'focal',focal);gl.drawArrays(gl.TRIANGLES,0,3);
 }
 function tick(now){
  if(disposed)return;raf=requestAnimationFrame(tick);if(!enabled||document.hidden){last=0;return;}if(!last)last=now-34;
  const elapsed=now-last;if(!paused&&elapsed>=32){last=now;particles.step(Math.min(elapsed/1000,1/30)*speed);steps++;dirty=true;}
  if(canvas.clientWidth&&canvas.clientHeight&&(dirty||canvas.width!==outW||canvas.height!==outH)){dirty=false;render();onFrame({particles:particles.count,steps,paused});}
 }
 const splash=()=>{particles.splash(0,0,0,2.5);paused=false;dirty=true;};
 const reset=()=>{particles.reset();yaw=.1;pitch=.1;zoom=4.4;dirty=true;};
 const pause=()=>{paused=true;dirty=true;};
 const resume=()=>{paused=false;last=0;dirty=true;};
 const down=e=>{if(e.button!==0)return;drag={id:e.pointerId,x:e.clientX,y:e.clientY,sx:e.clientX,sy:e.clientY};canvas.setPointerCapture(e.pointerId);};
 const move=e=>{if(!drag||drag.id!==e.pointerId)return;yaw-=(e.clientX-drag.x)*.008;pitch=clamp(pitch+(e.clientY-drag.y)*.008,-1.2,1.2);drag.x=e.clientX;drag.y=e.clientY;dirty=true;};
 const up=e=>{if(!drag||drag.id!==e.pointerId)return;if(e.type==='pointerup'&&Math.hypot(e.clientX-drag.sx,e.clientY-drag.sy)<5){const rect=canvas.getBoundingClientRect();particles.splash((e.clientX-rect.left-rect.width*.5)/rect.width*2,-(e.clientY-rect.top-rect.height*.5)/rect.height*2,.2,2.8);resume();}drag=null;};
 const wheel=e=>{e.preventDefault();zoom=clamp(zoom+e.deltaY*.004,3.6,7.5);dirty=true;};
 const key=e=>{if(![' ','Enter','Home','ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;e.preventDefault();if(e.key===' ')paused?resume():pause();else if(e.key==='Enter')splash();else if(e.key==='Home')reset();else if(e.key==='ArrowLeft')yaw-=.16;else if(e.key==='ArrowRight')yaw+=.16;else pitch=clamp(pitch+(e.key==='ArrowUp'?.12:-.12),-1.2,1.2);dirty=true;};
 const listeners=[['pointerdown',down],['pointermove',move],['pointerup',up],['pointercancel',up],['lostpointercapture',up],['wheel',wheel,{passive:false}],['keydown',key],['dblclick',reset]];
 for(const [name,fn,opts] of listeners)canvas.addEventListener(name,fn,opts);
 // Resizing while paused must still redraw.
 const observer=new ResizeObserver(()=>{dirty=true;});observer.observe(canvas);
 raf=requestAnimationFrame(tick);
 return {pause,resume,splash,reset,rotate:(amount=.65)=>{yaw+=amount;dirty=true;},slow:()=>{speed=.45;},normal:()=>{speed=1;},setActive(value){if(enabled!==!!value){enabled=!!value;last=0;dirty=true;}},dispose(){if(disposed)return;disposed=true;cancelAnimationFrame(raf);observer.disconnect();for(const [name,fn,opts] of listeners)canvas.removeEventListener(name,fn,opts);buffers.forEach(b=>b.dispose());gl.deleteVertexArray(vao);gl.deleteVertexArray(quad);gl.deleteBuffer(array);for(const p of [points,filter,surface])gl.deleteProgram(p);}};
}
