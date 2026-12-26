// Time-staggered, reversible particle trajectories. Each dot lifts from its
// own location in the fluid bed and assembles at its individual target.
export const FLOW_DURATION=1480;
export const DROP_DURATION=2350;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const ease=t=>t*t*(3-2*t);
const hash=i=>{const v=Math.sin(i*12.9898+78.233)*43758.5453;return v-Math.floor(v);};
export function flowProgress(index,elapsed,duration=FLOW_DURATION){
 if(!Number.isFinite(elapsed)||elapsed<=0)return 0;
 const delay=hash(index)*duration*.43,travel=duration*.56;
 return ease(clamp((elapsed-delay)/travel,0,1));
}
// Independent droplets: no grouping or shared rigid-body transforms. A dot
// slightly lower on the word tends to release earlier, but every dot has
// an individual release time, fall speed and outward scattering path.
export function rainDelay(i,normalizedHeight,duration=DROP_DURATION){
 return (.29*Math.pow(hash(i*13+7),2)+.07*clamp(normalizedHeight,0,1))*duration;
}
export function rainTravel(i,duration=DROP_DURATION){
 return (.45+.16*hash(i*31+9))*duration;
}
export function rainProgress(elapsed,delay,travel){
 return clamp((elapsed-delay)/travel,0,1);
}
export function gravityFall(t){
 t=clamp(t,0,1);
 return t<.72?.22*t+.78*t*t/.72:.72+.28*(1-Math.pow(1-(t-.72)/.28,2));
}
export class ParticleFlow {
 constructor(count){
  this.count=count;this.from=new Float32Array(count*3);this.fromLift=new Float32Array(count);
  this.delay=new Float32Array(count);this.travel=new Float32Array(count);this.scatterX=new Float32Array(count);this.scatterY=new Float32Array(count);this.drift=new Float32Array(count);
  this.started=0;this.direction=0;this.duration=FLOW_DURATION;
 }
 begin(positions,lift,now,direction,duration=FLOW_DURATION,spread={width:2.7,height:1.5}){
  this.from.set(positions);this.fromLift.set(lift);this.started=now;this.direction=direction;this.duration=duration;
  if(direction===-1){
   let ymin=Infinity,ymax=-Infinity;
   for(let i=0;i<this.count;i++){const y=positions[i*3+1];ymin=Math.min(ymin,y);ymax=Math.max(ymax,y);}
   const span=Math.max(.01,ymax-ymin);
   for(let i=0;i<this.count;i++){
    this.delay[i]=rainDelay(i,(positions[i*3+1]-ymin)/span,duration);
    this.travel[i]=rainTravel(i,duration);
    // Viewport-bounded full-width independent splash destinations.
    this.scatterX[i]=(2*hash(i*23+11)-1)*clamp(spread.width,.6,5.0);
    this.scatterY[i]=(2*hash(i*29+17)-1)*clamp(spread.height,.3,3.4)*.78;
    this.drift[i]=.30*(hash(i*19+3)-.5);
   }
  }
 }
 advance(positions,lift,goal,now,basinPoints=null){
  const elapsed=Math.max(0,now-this.started),direction=this.direction;
  for(let i=0;i<this.count;i++){
   const a=i*3;
   if(direction===-1){
    const t=rainProgress(elapsed,this.delay[i],this.travel[i]),fall=gravityFall(t);
    // Send individual beads outward into a screen-wide rain field before
    // they converge with the real dock fluid. No rigid groups or slabs.
    const settle=ease(clamp((t-.62)/.38,0,1));
    const envelope=t>0&&t<1?Math.sin(Math.PI*t):0;
    const scatter=Math.pow(envelope,.82);
    const drift=this.drift[i]*envelope;
    const baseX=this.from[a]*(1-settle)+goal[a]*settle;
    positions[a]=baseX*(1-scatter)+this.scatterX[i]*scatter+drift;
    positions[a+1]=this.from[a+1]*(1-settle)+goal[a+1]*settle+this.scatterY[i]*scatter;
    positions[a+2]=this.from[a+2]*(1-settle)+goal[a+2]*settle+.06*envelope*Math.sin(i*2.399963);
    lift[i]=this.fromLift[i]*(1-fall);
    continue;
   }
   const u=flowProgress(i,elapsed,this.duration),remaining=1-u;
   if(direction===1&&u===0&&this.fromLift[i]<.001&&basinPoints){
    this.from[a]=basinPoints[a];this.from[a+1]=basinPoints[a+1];this.from[a+2]=basinPoints[a+2];
   }
   const bend=u>0&&u<1?Math.sin(Math.PI*u):0,swirl=i*.017+elapsed*.004;
   positions[a]=(this.from[a]*remaining+goal[a]*u)*(1-.62*bend)+bend*.19*Math.sin(swirl);
   positions[a+1]=this.from[a+1]*remaining+goal[a+1]*u+bend*.06*Math.cos(swirl*1.3);
   positions[a+2]=this.from[a+2]*remaining+goal[a+2]*u+bend*.12*Math.sin(swirl*.7);
   lift[i]=this.fromLift[i]*remaining+(direction===1?1:0)*u;
  }
 }
}
