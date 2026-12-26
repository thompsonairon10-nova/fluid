import {WrappedGL} from './vendor/dli/wrappedgl.mjs';
import {Simulator} from './vendor/dli/simulator.mjs';
export const GPU_PARTICLES=3840;
export const DOMAIN=Object.freeze([27.4,11.9,7.3]);
const GRID=[25,11,7],WIDTH=64,HEIGHT=60;
const OFFSETS=[-1.37,-.36,-.365];
export function initialFlipPositions(seed=437){
 const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
 const p=[];
 for(let i=0;i<WIDTH*HEIGHT;i++)p.push([.05+random()*(DOMAIN[0]-.10),.06+random()*4.8,.05+random()*(DOMAIN[2]-.10)]);
 return p;
}
export function decodePositions(data,output){
 if(data.length!==GPU_PARTICLES*4||output.length!==GPU_PARTICLES*3)throw Error('Invalid GPU position buffer');
 for(let i=0;i<GPU_PARTICLES;i++){
  const a=i*4,b=i*3;
  for(let k=0;k<3;k++){
   const v=data[a+k];if(!Number.isFinite(v)||v<-.05||v>DOMAIN[k]+.05)throw Error('Invalid GPU particle position');
   output[b+k]=Math.max(0,Math.min(DOMAIN[k],v))*.10+OFFSETS[k];
  }
 }
 return output;
}
export class GPUFlipFluid {
 constructor({documentRef=document}={}){
  this.canvas=documentRef.createElement('canvas');this.canvas.width=64;this.canvas.height=64;
  this.count=GPU_PARTICLES;this.p=new Float32Array(this.count*3);this.rgba=new Float32Array(this.count*4);this.time=0;this.disposed=false;
  const gl=this.canvas.getContext('webgl',{alpha:false,antialias:false,preserveDrawingBuffer:false,powerPreference:'high-performance'});
  if(!gl)throw Error('Original PIC/FLIP requires WebGL1');
  this.gl=gl;
  try{
   for(const name of ['OES_texture_float','OES_texture_half_float','OES_texture_half_float_linear','WEBGL_color_buffer_float','EXT_color_buffer_half_float'])if(!gl.getExtension(name))throw Error('Missing PIC/FLIP GPU extension: '+name);
   if(gl.getParameter(gl.MAX_VERTEX_TEXTURE_IMAGE_UNITS)<2)throw Error('GPU vertex texture access unavailable');
   this.wgl=new WrappedGL(this.canvas,{alpha:false,antialias:false,powerPreference:'high-performance'});
   let ready=false;this.sim=new Simulator(this.wgl,()=>{ready=true;});
   if(!ready)throw Error('Bundled PIC/FLIP shaders did not initialize');
   this.reset();
   // Independent validation: one actual pressure/velocity/advection update
   // and float framebuffer readback. Unsupported devices fall back explicitly.
   this.step(1/60);
  }catch(error){this.dispose();throw error;}
 }
 reset(){
  if(this.disposed)return;
  this.time=0;
  const initial=initialFlipPositions();this.sim.reset(WIDTH,HEIGHT,initial,DOMAIN,GRID,6);
  // Clear GPU error states and require, rather than assume, float readback.
  this.read();
 }
 read(){
  const {wgl,gl,sim}=this;
  wgl.framebufferTexture2D(sim.simulationFramebuffer,wgl.FRAMEBUFFER,wgl.COLOR_ATTACHMENT0,wgl.TEXTURE_2D,sim.particlePositionTexture,0);
  const read=wgl.createReadState().bindFramebuffer(sim.simulationFramebuffer);
  wgl.resolveReadState(read);
  if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Incomplete PIC/FLIP particle framebuffer');
  this.rgba.fill(NaN);wgl.readPixels(read,0,0,WIDTH,HEIGHT,wgl.RGBA,wgl.FLOAT,this.rgba);
  const error=gl.getError();if(error!==gl.NO_ERROR)throw Error('PIC/FLIP WebGL error '+error);
  decodePositions(this.rgba,this.p);
  let spread=0;for(let i=0;i<this.p.length;i+=3)spread+=Math.abs(this.p[i]);
  if(spread<this.count*.04)throw Error('PIC/FLIP particle data collapsed');
 }
 step(dt=1/45){
  if(this.disposed||!Number.isFinite(dt)||dt<=0)return;
  const delta=Math.min(dt,1/30);this.time+=delta;
  this.sim.simulate(delta,[0,0,0],[0,0,0],[0,0,1],38*Math.sin(this.time*1.65));
  this.read();
 }
 dispose(){if(this.disposed)return;this.disposed=true;this.gl?.getExtension('WEBGL_lose_context')?.loseContext();}
}
