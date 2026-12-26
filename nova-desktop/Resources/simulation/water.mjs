import * as THREE from 'three';
import {frames} from './frames.js';
function decode(value,Type){
 const raw=atob(value),bytes=new Uint8Array(raw.length);
 for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);
 return new Type(bytes.buffer);
}
function geometry(frame){
 const q=decode(frame.p,Int16Array),n=decode(frame.n,Int8Array),ix=decode(frame.i,Uint16Array);
 const position=new Float32Array(q.length);
 for(let i=0;i<q.length;i++)position[i]=q[i]*.0001;
 const g=new THREE.BufferGeometry();
 g.setAttribute('position',new THREE.BufferAttribute(position,3));
 g.setAttribute('normal',new THREE.BufferAttribute(n,3,true));
 g.setIndex(new THREE.BufferAttribute(ix,1));g.computeBoundingSphere();return g;
}
// Hand-authored studio lighting texture: dark environment, soft rectangular
// emissive cards. Linear radiance, physically based dielectric material.
function studio(){
 const w=256,h=128,rgba=new Float32Array(w*h*4);
 const lights=[
 {d:new THREE.Vector3(3,-2,4).normalize(),a:.25,b:.44,k:3.4,c:[.98,1,1]},
 {d:new THREE.Vector3(-4,.9,-1.1).normalize(),a:.13,b:.72,k:2.2,c:[.89,.97,1]},
 {d:new THREE.Vector3(1.2,4,1).normalize(),a:.34,b:.19,k:2.3,c:[1,.98,.95]},
 {d:new THREE.Vector3(-2,1,3.4).normalize(),a:.20,b:.51,k:1.4,c:[.86,.95,1]}
 ];
 for(const l of lights){l.r=new THREE.Vector3().crossVectors(new THREE.Vector3(0,1,.01),l.d).normalize();l.u=new THREE.Vector3().crossVectors(l.d,l.r).normalize();}
 const r=new THREE.Vector3();
 const smooth=(x,a)=>1-THREE.MathUtils.smoothstep(x,a*.91,a*1.13);
 for(let y=0;y<h;y++){
  const theta=(y+.5)/h*Math.PI,cy=Math.cos(theta),sy=Math.sin(theta);
  for(let x=0;x<w;x++){
   const phi=(x+.5)/w*2*Math.PI;r.set(-Math.cos(phi)*sy,cy,Math.sin(phi)*sy);
   let R=.009,G=.011,B=.014;
   for(const l of lights){
    const z=r.dot(l.d);if(z<=0)continue;
    const f=l.k*smooth(Math.abs(r.dot(l.r)/z),l.a)*smooth(Math.abs(r.dot(l.u)/z),l.b);
    R+=f*l.c[0];G+=f*l.c[1];B+=f*l.c[2];
   }
   const i=(y*w+x)*4;rgba[i]=R;rgba[i+1]=G;rgba[i+2]=B;rgba[i+3]=1;
  }
 }
 const tex=new THREE.DataTexture(rgba,w,h,THREE.RGBAFormat,THREE.FloatType);
 tex.mapping=THREE.EquirectangularReflectionMapping;tex.colorSpace=THREE.LinearSRGBColorSpace;tex.needsUpdate=true;return tex;
}
export function createSimulatedWater(canvas,{onFrame=()=>{}}={}){
 const renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'});
 renderer.setClearColor(0x000000,1);renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.4;
 const scene=new THREE.Scene();scene.background=new THREE.Color(0x000000);
 const camera=new THREE.PerspectiveCamera(30,1,.1,100);
 const env=studio();const pmrem=new THREE.PMREMGenerator(renderer);
 const target=pmrem.fromEquirectangular(env);scene.environment=target.texture;env.dispose();pmrem.dispose();
 const waterMaterial=new THREE.MeshPhysicalMaterial({
  color:0xf9fdff,metalness:0,roughness:.018,transmission:1,ior:1.333,
  thickness:.50,attenuationDistance:7,attenuationColor:new THREE.Color(0xd6f6ff),
  envMapIntensity:1.35,specularIntensity:1
 });
 // Supply studio light reflected through the rear of transparent water,
// without showing a studio backdrop on the black desktop itself.
// This augments Three's screen-space transmission with refraction IBL.
waterMaterial.onBeforeCompile=shader=>{
 shader.fragmentShader=shader.fragmentShader.replace('#include <transmission_fragment>',`#include <transmission_fragment>
 #if defined(USE_TRANSMISSION) && defined(ENVMAP_TYPE_PMREM)
  vec3 waterRefracted=normalize(refract(-v,n,1.0/material.ior)+0.20*n);
  vec3 waterEnv=textureLod(envMap,envMapRotation*waterRefracted,roughnessToMip(0.075)).rgb;
  float waterFresnel=0.0204+0.9796*pow(1.0-clamp(dot(v,n),0.0,1.0),5.0);
  totalDiffuse+=(waterEnv*0.28+vec3(0.012,0.018,0.023))*(1.0-waterFresnel);
 #endif`);
};
const geometryCache=new Map();
 const get=i=>{if(!geometryCache.has(i))geometryCache.set(i,geometry(frames[i]));return geometryCache.get(i);};
 const liquid=new THREE.Mesh(get(10),waterMaterial);scene.add(liquid);
 const drops=new THREE.InstancedMesh(new THREE.SphereGeometry(1,12,8),waterMaterial,70);drops.count=0;scene.add(drops);
 const pose=new THREE.Object3D();
 let previous=-1, width=0, height=0, paused=false, index=10, direction=1, accumulator=0, last=0;
 let yaw=1.10,pitch=.23, zoom=6.5, drag=null, frameId=0, dirty=true,speed=1, disposed=false,enabled=true;
 const max=frames.length-1, min=0;
 function applyFrame(i){
  if(previous===i)return;
  previous=i;liquid.geometry=get(i);
  const d=decode(frames[i].d,Int16Array);drops.count=Math.min(70,d.length/3);
  for(let k=0;k<drops.count;k++){
   pose.position.set(d[k*3]*.0001,d[k*3+1]*.0001,d[k*3+2]*.0001);
   pose.scale.setScalar(.018+.009*(k%4)/3);pose.updateMatrix();drops.setMatrixAt(k,pose.matrix);
  }
  drops.instanceMatrix.needsUpdate=true;drops.computeBoundingSphere();onFrame({frame:frames[i].frame,paused,triangles:frames[i].triangles});
 }
 function cameraPose(){camera.position.set(zoom*Math.cos(pitch)*Math.sin(yaw),zoom*Math.sin(pitch),zoom*Math.cos(pitch)*Math.cos(yaw));camera.lookAt(0,0,0);}
 function tick(now){
  if(disposed)return;
  frameId=requestAnimationFrame(tick);
  if(document.hidden||!enabled){last=0;return;}
  const delta=last?Math.min(100,Math.max(0,now-last)):0;last=now;
  if(!paused){accumulator+=delta*speed;while(accumulator>=50){accumulator-=50;index+=direction;if(index>=max){index=max;direction=-1;}else if(index<=min){index=min;direction=1;}dirty=true;}}
  const w=Math.max(1,Math.round(canvas.clientWidth)),h=Math.max(1,Math.round(canvas.clientHeight));
  if(w!==width||h!==height){
   width=w;height=h;renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.25,900/Math.max(w,h)));renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();dirty=true;
  }
  if(!dirty)return;dirty=false;applyFrame(index);cameraPose();renderer.render(scene,camera);
 }
 const pause=()=>{paused=!paused;dirty=true;onFrame({frame:frames[index].frame,paused,triangles:frames[index].triangles});};
 const splash=()=>{index=0;direction=1;accumulator=0;paused=false;dirty=true;};
 const reset=()=>{yaw=1.10;pitch=.23;zoom=6.5;dirty=true;};
 const pointerDown=e=>{if(e.button!==0)return;drag={id:e.pointerId,x:e.clientX,y:e.clientY,startX:e.clientX,startY:e.clientY};canvas.setPointerCapture(e.pointerId);};
 const pointerMove=e=>{if(!drag||e.pointerId!==drag.id)return;yaw-=(e.clientX-drag.x)*.008;pitch=THREE.MathUtils.clamp(pitch+(e.clientY-drag.y)*.008,-1.2,1.2);drag.x=e.clientX;drag.y=e.clientY;dirty=true;};
 const pointerUp=e=>{if(!drag||e.pointerId!==drag.id)return;const tap=e.type==='pointerup'&&Math.hypot(e.clientX-drag.startX,e.clientY-drag.startY)<5;drag=null;if(tap)splash();};
 const wheel=e=>{e.preventDefault();zoom=THREE.MathUtils.clamp(zoom+e.deltaY*.005,4.5,9.5);dirty=true;};
 const key=e=>{if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown',' ','Home','Enter'].includes(e.key))e.preventDefault();else return;if(e.key===' ')pause();else if(e.key==='Enter')splash();else if(e.key==='Home')reset();else if(e.key==='ArrowLeft')yaw-=.16;else if(e.key==='ArrowRight')yaw+=.16;else if(e.key==='ArrowUp')pitch=Math.min(1.2,pitch+.12);else pitch=Math.max(-1.2,pitch-.12);dirty=true;};
 canvas.addEventListener('pointerdown',pointerDown);canvas.addEventListener('pointermove',pointerMove);canvas.addEventListener('pointerup',pointerUp);canvas.addEventListener('pointercancel',pointerUp);canvas.addEventListener('wheel',wheel,{passive:false});canvas.addEventListener('keydown',key);canvas.addEventListener('dblclick',reset);
 if(matchMedia('(prefers-reduced-motion: reduce)').matches)paused=true;
 frameId=requestAnimationFrame(tick);
 return {setActive(value){const next=!!value;if(next!==enabled){enabled=next;last=0;dirty=true;}},pause:()=>{if(!paused)pause();},resume:()=>{if(paused)pause();},splash,reset,rotate:(amount=.65)=>{yaw+=amount;dirty=true;},slow:()=>{speed=.45;},normal:()=>{speed=1;},dispose(){
  disposed=true;cancelAnimationFrame(frameId);for(const g of geometryCache.values())g.dispose();drops.geometry.dispose();waterMaterial.dispose();target.dispose();renderer.dispose();
  canvas.removeEventListener('pointerdown',pointerDown);canvas.removeEventListener('pointermove',pointerMove);canvas.removeEventListener('pointerup',pointerUp);canvas.removeEventListener('pointercancel',pointerUp);canvas.removeEventListener('wheel',wheel);canvas.removeEventListener('keydown',key);canvas.removeEventListener('dblclick',reset);
 }};
}
