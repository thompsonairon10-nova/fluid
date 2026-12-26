import {ParticleFluid} from './particles.mjs';
import {GPUFlipFluid} from './gpu-flip.mjs';
import {ParticleFlow,DROP_DURATION} from './flow.mjs';
import {voxelize,novaVoxelTarget,voxelForm,VoxelRenderer} from './voxels.mjs';
import {HoverReaction,particleContact,pointerToNDC} from './hover.mjs';
import {ParticleGrab} from './grab.mjs';
import {paletteFor,colorCommand} from './colors.mjs';
export {colorCommand};
import {validateGeometry,geometryPoints,visualPrompt} from './geometry.mjs';
export {visualPrompt};
import {makeTarget,mouthTarget,poseMouth,textTarget,novaTarget,spokenConcept} from './targets.mjs';
export {spokenConcept};
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const VERT=`#version 300 es
precision highp float;
layout(location=0) in vec3 position;
layout(location=1) in float lift;
layout(location=2) in float grabWeight;
uniform vec3 right,up,forward;
uniform float distance,focal,width,height,time,dockOffset;
uniform vec2 pointer,grabOffset;uniform float hoverStrength,hoverRadius,hoverMotion,grabActive;
out float light;out float gradient;out float dockness;out float reactive;out float grabbed;
void main(){
 vec3 view=vec3(dot(position,right),dot(position,up),dot(position,forward)-distance);
 float z=-view.z;float near=.1,far=20.;
 gl_Position=vec4(view.x*focal*height/width,view.y*focal,(far+near)/(near-far)*view.z+2.*far*near/(near-far),z);
 dockness=1.-lift;gl_Position.y+=dockOffset*dockness*gl_Position.w;
 // Repel each nearby vertex in screen space, then animate it back elastically
 // as the pointer strength eases to zero. Aspect correction makes the halo
 // circular on wide displays, and the displacement never affects hit testing.
 vec2 aspectScale=vec2(width/height,1.);
 vec2 diff=(gl_Position.xy/gl_Position.w-pointer)*aspectScale;
 float d=length(diff),angle=float(gl_VertexID)*2.399963;
 vec2 dir=d>.0001?diff/d:vec2(cos(angle),sin(angle));
 reactive=hoverStrength*(1.-smoothstep(0.,hoverRadius,d));
 float wave=sin(d*100.-time*10.)*.003;
 float push=reactive*(.015+wave)*hoverMotion;
 gl_Position.xy+=(dir*push/aspectScale)*gl_Position.w;
 gl_Position.xy+=grabOffset*grabWeight*gl_Position.w;grabbed=grabWeight*grabActive;
 light=clamp(.74+position.z*.32+position.y*.20,.36,1.);
 gradient=clamp(.5+position.y*.45+position.x*mix(.34,.42,dockness)+.13*sin(float(gl_VertexID)*.051+time*.25),0.,1.);
 // Different stable bead diameters, with only a tiny time-dependent variation.
 float radiusScale=.91+.13*sin(float(gl_VertexID)*2.39996)+.025*sin(float(gl_VertexID)*.8+time*1.7);
 gl_PointSize=clamp((mix(4.15,6.05,dockness)*height/650.)*5.9/z*radiusScale,1.9,8.2);
}`;
const FRAG=`#version 300 es
precision highp float;
in float light;in float gradient;in float dockness;in float reactive;in float grabbed;uniform vec3 colorA,colorB,colorC,activityTint;uniform float activityAmount,particleAlpha;out vec4 color;
void main(){
 vec2 q=(gl_PointCoord-.5)*2.;float rr=dot(q,q);if(rr>1.)discard;
 float r=sqrt(rr);
 vec3 normal=vec3(q.x,-q.y,sqrt(max(0.,1.-rr)));
 vec3 base=gradient<.5?mix(colorA,colorB,gradient*2.):mix(colorB,colorC,(gradient-.5)*2.);
 base=mix(base,activityTint,activityAmount*.50);
 // Physically inspired shaded droplet impostor: curved surface normal,
 // cool broad softbox reflection, small wet specular and a Fresnel rim.
 vec3 key=normalize(vec3(-.43,.60,.76));
 float diffuse=max(0.,dot(normal,key));
 float softbox=pow(max(0.,dot(normal,normalize(vec3(-.30,.42,1.)))),12.);
 float wet=pow(max(0.,dot(normal,normalize(vec3(-.38,.48,1.)))),38.);
 float rim=pow(1.-normal.z,3.);
 float edge=1.-smoothstep(.80,1.,r);
 float depth=.54+.46*light;
 vec3 transmitted=base*(.24+.76*diffuse)*depth;
 vec3 reflection=vec3(.55,.80,1.)*(.16*softbox+.11*rim)+vec3(1.,.97,.91)*(.58*wet);
 vec3 liquid=(transmitted+reflection)*(1.-.27*smoothstep(.70,1.,r));
 liquid=mix(liquid,vec3(.82,.98,1.),max(reactive*.23,grabbed*.18));
 color=vec4(liquid,edge*mix(.88,.98,dockness)*particleAlpha);
}`;
function program(gl){
 const shaders=[gl.VERTEX_SHADER,gl.FRAGMENT_SHADER].map((type,i)=>{const s=gl.createShader(type);gl.shaderSource(s,i?FRAG:VERT);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s;});
 const p=gl.createProgram();shaders.forEach(s=>gl.attachShader(p,s));gl.linkProgram(p);shaders.forEach(s=>gl.deleteShader(s));if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));return p;
}
export function createDotBody(canvas,{interactionSurface=canvas,onFrame=()=>{},onError=()=>{}}={}){
 const gl=canvas.getContext('webgl2',{alpha:true,premultipliedAlpha:true,antialias:true,powerPreference:'high-performance'});if(!gl)throw Error('WebGL2 unavailable');
 const fluid=new ParticleFluid({spacing:.118,iterations:2});
 const fallbackBasin=()=>new ParticleFluid({spacing:.105,h:.19,iterations:2,basin:true,count:fluid.count});
 let basin,engine,engineReason="";
 try{basin=new GPUFlipFluid();engine="gpu-pic-flip";}catch(error){basin=fallbackBasin();engine="cpu-pbf-fallback";engineReason=String(error.message??error).slice(0,250);}
 // Each physical fluid particle drives twelve visual tracer dots. The 11,496
 // dots are real time, not prerecorded particles; the solver has 958 bodies in each mode.
 const copies=12,n=fluid.count*copies,positions=new Float32Array(n*3),scratch=new Float32Array(n*3),basinScratch=new Float32Array(n*3),lift=new Float32Array(n),flow=new ParticleFlow(n),centerFlow=new ParticleFlow(n),
 mouth=mouthTarget(n),mouthPoints=new Float32Array(n*3),cache=new Map();
 let mode=33,wanted=33,custom=null,mouthWidth=.24,mouthOpen=.12,paused=matchMedia('(prefers-reduced-motion: reduce)').matches,enabled=true,disposed=false,dirty=true,steps=0,raf=0,last=0,lastPhysics=0,speed=1;
 let yaw=.08,pitch=.035,zoom=5.9,w=0,h=0,drag=null,time=0,paletteMode="auto",docked=false,viewYaw=.08,viewPitch=.035,phase="centered",flowDirection=0,centerMorphUntil=0,centerMorphStart=0;
 const hues=paletteFor("auto",2).map(c=>[...c]);
 const activityColors=Object.freeze({offline:[.3,.4,.55],idle:[.3,.4,.55],opening:[.22,.66,1],waiting:[.26,.72,1],working:[1,.52,.15],reply:[.58,.39,1],'reply-ready':[.18,.92,.72],stopping:[1,.76,.28],failed:[1,.18,.30]});
 let activityState='idle',activityTarget=0,activityAmount=0,activityTint=[...activityColors.idle];
 const focalBase=1/Math.tan(30*Math.PI/360);
 const hover=new HoverReaction(),hoverReduced=matchMedia("(prefers-reduced-motion: reduce)"),grab=new ParticleGrab(n);let screenMetrics=null;
 const p=program(gl),vao=gl.createVertexArray(),vbo=gl.createBuffer(),liftBuffer=gl.createBuffer(),grabBuffer=gl.createBuffer();gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,vbo);gl.bufferData(gl.ARRAY_BUFFER,positions,gl.DYNAMIC_DRAW);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,3,gl.FLOAT,false,0,0);gl.bindBuffer(gl.ARRAY_BUFFER,liftBuffer);gl.bufferData(gl.ARRAY_BUFFER,lift,gl.DYNAMIC_DRAW);gl.enableVertexAttribArray(1);gl.vertexAttribPointer(1,1,gl.FLOAT,false,0,0);gl.bindBuffer(gl.ARRAY_BUFFER,grabBuffer);gl.bufferData(gl.ARRAY_BUFFER,grab.weights,gl.DYNAMIC_DRAW);gl.enableVertexAttribArray(2);gl.vertexAttribPointer(2,1,gl.FLOAT,false,0,0);
 const uniforms=Object.fromEntries(['right','up','forward','distance','focal','width','height','time','colorA','colorB','colorC','dockOffset','pointer','hoverStrength','hoverRadius','hoverMotion','grabOffset','grabActive','activityTint','activityAmount','particleAlpha'].map(k=>[k,gl.getUniformLocation(p,k)]));
 function fluidPoints(source=fluid){const out=source===fluid?scratch:basinScratch;
  for(let i=0;i<n;i++){const j=Math.floor(i*source.count/n)*3,a=i*3,angle=i*2.399963+time*.54,beta=i*1.618+time*.31,r=.023+(i%copies)*.003;out[a]=source.p[j]+r*Math.cos(angle)*Math.sin(beta);out[a+1]=source.p[j+1]+r*Math.sin(angle)*Math.sin(beta);out[a+2]=source.p[j+2]+r*Math.cos(beta);}
  return out;
 }
 let voxelRenderer=null;
 try{voxelRenderer=new VoxelRenderer(gl,n);}catch{ /* preserve the particle body on older hardware */ }
 const voxelCache=new Map();let voxelAlpha=voxelRenderer?1:0;
 cache.set(33,novaTarget(n));
 function voxelTarget(id){
  if(!voxelRenderer||!voxelForm(id))return null;
  if(voxelCache.has(id))return voxelCache.get(id);
  if(id===33){const v=novaVoxelTarget(n);voxelCache.set(id,v);return v;}
  const raw=id===30?custom:(cache.get(id)??makeTarget(id,n));
  if(!raw)return null;
  if(id!==30&&!cache.has(id))cache.set(id,raw);
  const v=voxelize(raw,id===30 ? .052 : .105);
  voxelCache.set(id,v);return v;
 }
 positions.set(voxelTarget(33)?.points??cache.get(33));lift.fill(1);
 function target(){
  if(wanted===31)return fluidPoints(basin);
  if(wanted===2)return fluidPoints();
  if(wanted===18)return poseMouth(mouth,mouthPoints,mouthWidth,mouthOpen);
  const v=voxelTarget(wanted);if(v)return v.points;
  if(wanted===30)return custom??fluidPoints();
  if(!cache.has(wanted))cache.set(wanted,makeTarget(wanted,n));
  return cache.get(wanted);
 }
 function draw(){
  const cw=Math.max(1,canvas.clientWidth),ch=Math.max(1,canvas.clientHeight),s=Math.min(devicePixelRatio||1,900/Math.max(cw,ch));
  const nw=Math.max(1,Math.round(cw*s)),nh=Math.max(1,Math.round(ch*s));if(nw!==w||nh!==h){w=nw;h=nh;canvas.width=w;canvas.height=h;}
  gl.viewport(0,0,w,h);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.enable(gl.BLEND);
  gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.enable(gl.DEPTH_TEST);gl.useProgram(p);gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,vbo);gl.bufferSubData(gl.ARRAY_BUFFER,0,positions);gl.bindBuffer(gl.ARRAY_BUFFER,liftBuffer);gl.bufferSubData(gl.ARRAY_BUFFER,0,lift);if(grab.dirty){gl.bindBuffer(gl.ARRAY_BUFFER,grabBuffer);gl.bufferSubData(gl.ARRAY_BUFFER,0,grab.weights);grab.dirty=false;}
  gl.uniform3f(uniforms.right,Math.cos(viewYaw),0,-Math.sin(viewYaw));gl.uniform3f(uniforms.forward,Math.sin(viewYaw)*Math.cos(viewPitch),Math.sin(viewPitch),Math.cos(viewYaw)*Math.cos(viewPitch));gl.uniform3f(uniforms.up,-Math.sin(viewYaw)*Math.sin(viewPitch),Math.cos(viewPitch),-Math.cos(viewYaw)*Math.sin(viewPitch));gl.uniform1f(uniforms.distance,zoom);const focal=focalBase*Math.min(740,cw*.94,ch*.86)/ch;const margin=ch<=420?48:cw<=700?67:94;const dockOffset=-1+2*margin/ch;screenMetrics={width:cw,height:ch,focal,zoom,yaw:viewYaw,pitch:viewPitch,dockOffset};gl.uniform1f(uniforms.focal,focal);gl.uniform1f(uniforms.dockOffset,dockOffset);gl.uniform2f(uniforms.pointer,hover.x,hover.y);gl.uniform1f(uniforms.hoverStrength,hover.strength);gl.uniform1f(uniforms.hoverRadius,clamp(2*32/ch,.055,.20));gl.uniform1f(uniforms.hoverMotion,hoverReduced.matches?0:1);gl.uniform2f(uniforms.grabOffset,grab.x,grab.y);gl.uniform1f(uniforms.grabActive,grab.active?1:Math.min(1,Math.hypot(grab.x,grab.y)*8));gl.uniform1f(uniforms.width,w);gl.uniform1f(uniforms.height,h);gl.uniform1f(uniforms.time,time);gl.uniform3fv(uniforms.colorA,hues[0]);gl.uniform3fv(uniforms.colorB,hues[1]);gl.uniform3fv(uniforms.colorC,hues[2]);
  gl.uniform3fv(uniforms.activityTint,activityTint);
  const beat=paused||hoverReduced.matches?1:.82+.18*Math.sin(time*5.2);
  gl.uniform1f(uniforms.activityAmount,activityAmount*beat);
  gl.uniform1f(uniforms.particleAlpha,1-voxelAlpha);
  if(voxelAlpha<.995)gl.drawArrays(gl.POINTS,0,n);
  if(voxelRenderer&&voxelAlpha>.005)voxelRenderer.draw(voxelTarget(wanted),positions,lift,grab.weights,{...screenMetrics,width:w,height:h},{alpha:voxelAlpha,hover,grab,hoverRadius:clamp(2*32/ch,.055,.20),motion:hoverReduced.matches?0:1,hues,activityTint,activityAmount:activityAmount*beat});

 }
 function tick(now){
  if(disposed)return;raf=requestAnimationFrame(tick);
  if(!enabled||document.hidden){last=0;lastPhysics=0;return;}
  if(!last)last=now-16;const dt=Math.min(.08,Math.max(.001,(now-last)/1000));last=now;
  try{
   hover.contact(!grab.active&&hover.tracking&&particleContact(positions,lift,{x:hover.tx,y:hover.ty},screenMetrics,voxelAlpha>.5?7:5));
   const hoverChanged=hover.update(dt),grabChanged=grab.step(dt);if(hoverChanged||grabChanged)dirty=true;
   if(!paused){
    time+=dt*speed;
    const ak=1-Math.exp(-dt*5);
    activityAmount+=(activityTarget-activityAmount)*ak;
    const tint=activityColors[activityState];
    for(let k=0;k<3;k++)activityTint[k]+=(tint[k]-activityTint[k])*ak;
    const turn=phase==="docked"?.065:yaw,pivot=phase==="docked"?.25:pitch;
    viewYaw+=(turn-viewYaw)*(1-Math.exp(-dt*4));viewPitch+=(pivot-viewPitch)*(1-Math.exp(-dt*4));
    // The fall itself has independent gravity-driven trajectories. Keep the
    // landing target stable while airborne; only start advancing the expensive
    // PIC/FLIP pressure solve when the falling droplets reach the dock.
    const basinActive=phase==="docked"||phase==="rising"||phase==="lowering";
    if((basinActive||wanted===2&&phase==="centered")&&now-lastPhysics>=32){lastPhysics=now;
     if(basinActive){try{basin.step(Math.min(1/30,dt*2)*speed);}catch(error){basin.dispose?.();basin=fallbackBasin();engine="cpu-pbf-fallback";engineReason=String(error.message??error).slice(0,250);}}
     else fluid.step(Math.min(1/30,dt*2)*speed);steps++;}
    const goal=target(),blend=1-Math.exp(-dt*(wanted===18?12:5.0));
    const palette=paletteFor(paletteMode,wanted);for(let c=0;c<3;c++)for(let k=0;k<3;k++)hues[c][k]+=(palette[c][k]-hues[c][k])*(1-Math.exp(-dt*3.8));
    if(flowDirection!==0){flow.advance(positions,lift,goal,now,flowDirection===1?fluidPoints(basin):null);}
    else if(centerMorphUntil>0){centerFlow.advance(positions,lift,goal,now);if(now>=centerMorphUntil)centerMorphUntil=0;}
    else{lift.fill(phase==="centered"?1:0);const stableVoxel=!!voxelTarget(wanted);for(let i=0;i<positions.length;i++){const drift=(wanted===2||wanted===31||stableVoxel)?0:.007*Math.sin(time*2.6+i*1.23+goal[i]*7.);positions[i]+=(goal[i]+drift-positions[i])*blend;}}
    const wantsVoxels=!!voxelTarget(wanted)&&phase==='centered'&&flowDirection===0&&centerMorphUntil===0;
    voxelAlpha=wantsVoxels?Math.min(1,voxelAlpha+dt*5):0;
    mode=wanted;dirty=true;
   }
   if(dirty&&canvas.clientWidth&&canvas.clientHeight){draw();dirty=false;onFrame({grabbing:grab.active,grabCount:grab.count,lastGrabCount:grab.lastCount,grabDX:grab.x,grabDY:grab.y,peakGrabDistance:grab.peak,hoverContact:hover.active,hoverStrength:hover.strength,hoverX:hover.x,hoverY:hover.y,voxelCount:voxelAlpha>.005?(voxelTarget(wanted)?.leaders.length??0):0,voxelBlend:voxelAlpha,morphProgress:centerMorphUntil>0?clamp((now-centerMorphStart)/(centerMorphUntil-centerMorphStart),0,1):1,lifted:lift.reduce((a,b)=>a+b,0)/n,particles:n,physicsParticles:wanted===31?basin.count:wanted===2?fluid.count:0,steps,paused,shape:mode,engine:wanted===31?engine:wanted===2?"cpu-pbf-free-water":"particle-morph",engineReason:wanted===31?engineReason:""});}
  }catch(err){dispose();onError(err);}
 }
 const setForm=(id,width=.24,opening=.12)=>{
  id=Number(id);if(!Number.isInteger(id)||id<1||id>33||(id===30&&!custom))return false;
  if(id!==wanted){
   grab.release();voxelAlpha=0;
   if(phase==="centered"&&!paused&&flowDirection===0){centerMorphStart=performance.now();const duration=id===18?750:900;centerMorphUntil=centerMorphStart+duration;centerFlow.begin(positions,lift,centerMorphStart,1,duration);}
   wanted=id;dirty=true;if(paused){positions.set(target());mode=id;centerMorphUntil=0;voxelAlpha=voxelTarget(id)&&phase==='centered'?1:0;}
  }
  if(id===18){mouthWidth=width;mouthOpen=opening;if(paused){positions.set(target());dirty=true;}}
  return true;
 };
 const geometryShape=raw=>{custom=geometryPoints(validateGeometry(raw),n);voxelCache.delete(30);dirty=true;return true;};
 const textShape=text=>{custom=textTarget(text,n);voxelCache.delete(30);dirty=true;return true;};
 const setColor=value=>{paletteMode=value;if(paused){const palette=paletteFor(value,wanted);for(let i=0;i<3;i++)hues[i].splice(0,3,...palette[i]);}dirty=true;};
 const pause=()=>{paused=true;dirty=true;};const resume=()=>{paused=false;last=0;dirty=true;};
 const splash=()=>{fluid.splash(0,0,0,2.5);resume();};
 const reset=()=>{fluid.reset();yaw=.08;pitch=.035;zoom=5.9;dirty=true;if(paused&&wanted===2)positions.set(fluidPoints());};
 const overControls=e=>!!e.target?.closest?.('#transcript,#terminal,#work-window,button,input,textarea,a');
 const down=e=>{
  if(e.button!==0||!enabled||drag)return;
  const rect=canvas.getBoundingClientRect(),pointer=pointerToNDC(e.clientX,e.clientY,rect);
  const canGrab=!e.shiftKey&&pointer&&screenMetrics&&(!overControls(e)||interactionSurface.classList?.contains('body-front'));
  if(canGrab&&grab.begin(positions,lift,pointer,screenMetrics,voxelAlpha>.5?{contactRadius:7}:undefined)){
   drag={kind:'grab',id:e.pointerId,x:e.clientX,y:e.clientY};hover.leave();dirty=true;e.preventDefault();interactionSurface.setPointerCapture(e.pointerId);return;
  }
  if(overControls(e))return;
  drag={kind:'orbit',id:e.pointerId,x:e.clientX,y:e.clientY,sx:e.clientX,sy:e.clientY};interactionSurface.setPointerCapture(e.pointerId);
 };
 const move=e=>{
  if(!enabled)return;
  if(drag?.id===e.pointerId&&drag.kind==='grab'){
   const rect=canvas.getBoundingClientRect();
   if(rect.width>0&&rect.height>0){grab.move(clamp(2*(e.clientX-rect.left)/rect.width-1,-1,1),clamp(1-2*(e.clientY-rect.top)/rect.height,-1,1));dirty=true;}
   return;
  }
  if(e.pointerType!=='touch'){hover.move(e.clientX,e.clientY,canvas.getBoundingClientRect(),e.pointerType||'mouse');dirty=true;}
  if(!drag||drag.id!==e.pointerId)return;
  yaw-=(e.clientX-drag.x)*.008;pitch=clamp(pitch+(e.clientY-drag.y)*.008,-1.2,1.2);drag.x=e.clientX;drag.y=e.clientY;
  if(paused){viewYaw=yaw;viewPitch=pitch;}dirty=true;
 };
 const up=e=>{
  if(!drag||drag.id!==e.pointerId)return;
  if(drag.kind==='grab'){grab.release();hover.leave();dirty=true;}
  else if(wanted===2&&e.type==='pointerup'&&Math.hypot(e.clientX-drag.sx,e.clientY-drag.sy)<5)splash();drag=null;
 };
 const wheel=e=>{if(!enabled||overControls(e))return;e.preventDefault();zoom=clamp(zoom+e.deltaY*.004,3.9,8.5);dirty=true;};
 const key=e=>{if(![' ','Enter','Home','ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;e.preventDefault();if(e.key===' ')paused?resume():pause();else if(e.key==='Enter'){if(wanted===2)splash();}else if(e.key==='Home'){yaw=.08;pitch=.035;zoom=5.9;dirty=true;}else if(e.key==='ArrowLeft')yaw-=.16;else if(e.key==='ArrowRight')yaw+=.16;else pitch=clamp(pitch+(e.key==='ArrowUp'?.12:-.12),-1.2,1.2);if(paused){viewYaw=yaw;viewPitch=pitch;}dirty=true;};
 const leave=()=>{hover.leave();dirty=true;};
 const listeners=[['pointerdown',down],['pointermove',move],['pointerleave',leave],['pointerup',up],['pointercancel',up],['lostpointercapture',up],['wheel',wheel,{passive:false}],['dblclick',e=>{if(enabled&&!overControls(e))reset();}]];
 for(const [name,fn,opts] of listeners)interactionSurface.addEventListener(name,fn,opts);canvas.addEventListener('keydown',key);
 const observer=new ResizeObserver(()=>{dirty=true;});observer.observe(canvas);
 function setPhase(next){if(next===phase)return;phase=next;centerMorphUntil=0;const direction=next==="rising"?1:(next==="reforming"||next==="lowering")?-1:0;if(direction!==flowDirection){flowDirection=direction;if(direction){
 const metrics=screenMetrics;
 const halfHeight=metrics?metrics.zoom/metrics.focal:1.5;
 const spread={width:metrics?halfHeight*metrics.width/metrics.height*.94:2.7,height:halfHeight};
 flow.begin(positions,lift,performance.now(),direction,direction===-1?DROP_DURATION:undefined,spread);
 }else lift.fill(next==="centered"?1:0);}if(paused){lift.fill(next==="centered"||next==="rising"?1:0);voxelAlpha=next==='centered'&&voxelTarget(wanted)?1:0;dirty=true;}}
 function dispose(){if(disposed)return;disposed=true;cancelAnimationFrame(raf);observer.disconnect();for(const [name,fn,opts] of listeners)interactionSurface.removeEventListener(name,fn,opts);canvas.removeEventListener('keydown',key);basin.dispose?.();voxelRenderer?.dispose();gl.deleteVertexArray(vao);gl.deleteBuffer(vbo);gl.deleteBuffer(liftBuffer);gl.deleteBuffer(grabBuffer);gl.deleteProgram(p);}
 raf=requestAnimationFrame(tick);
 const setActivity=(state,amount)=>{if(!Object.hasOwn(activityColors,state))return;const a=Number.isFinite(amount)?clamp(amount,0,1):0;if(state===activityState&&a===activityTarget)return;activityState=state;activityTarget=a;if(paused||hoverReduced.matches){activityAmount=a;activityTint=[...activityColors[state]];}dirty=true;};
 return {setForm,setPhase,setActivity,textShape,geometryShape,setColor,engineStatus:()=>({engine,reason:engineReason,physicsParticles:basin.count,visibleParticles:n}),setDocked(value){if(docked!==!!value){docked=!!value;dirty=true;if(paused){viewYaw=docked?.06:yaw;viewPitch=docked?.25:pitch;}}},pause,resume,splash,reset,rotate:(amount=.65)=>{yaw+=amount;dirty=true;},slow:()=>{speed=.45;},normal:()=>{speed=1;},setActive(value){if(enabled!==!!value){enabled=!!value;last=0;lastPhysics=0;if(!enabled){hover.leave();grab.release();drag=null;}dirty=true;}},dispose};
}
