// Position-based fluid simulation in a bounded 3D volume. No frame playback.
// Uniform-grid neighbor queries, iterative density constraints, capped impulses
// and XSPH-style velocity relaxation keep CPU and memory use predictable.
const clamp=(v,l,h)=>Math.max(l,Math.min(h,v));
export class ParticleFluid {
 constructor({spacing=.112,h=.205,iterations=3,seed=701,basin=false,count=958}={}){
  if(!(spacing>.07&&spacing<.2&&h>spacing&&h<=.35&&iterations>=1&&iterations<=5))throw Error('Invalid fluid configuration');
  this.spacing=spacing;this.h=h;this.iterations=iterations;this.seed=seed;this.time=0;this.basin=!!basin;
  const points=[],r=.72;
  if(this.basin){
   if(!Number.isInteger(count)||count<1||count>1800)throw Error("Invalid basin particle count");
   const nx=26,nz=7;for(let i=0;i<count;i++){const ix=i%nx,iz=Math.floor(i/nx)%nz,iy=Math.floor(i/(nx*nz));points.push((ix-(nx-1)/2)*spacing+(this.random()-.5)*spacing*.08,-.33+iy*spacing,(iz-(nz-1)/2)*spacing+(this.random()-.5)*spacing*.08);}
  }else for(let z=-r;z<=r;z+=spacing)for(let y=-r;y<=r;y+=spacing)for(let x=-r;x<=r;x+=spacing)if(x*x+y*y+z*z<r*r){
   points.push(x+(this.random()-.5)*spacing*.12,y+(this.random()-.5)*spacing*.12,z+(this.random()-.5)*spacing*.12);
  }
  this.count=points.length/3; this.initial=new Float32Array(points);
  this.p=new Float32Array(points);this.v=new Float32Array(points.length);this.old=new Float32Array(points.length);this.delta=new Float32Array(points.length);
  this.lambdas=new Float32Array(this.count);this.side=Math.ceil(4.8/h)+2;this.head=new Int32Array(this.side**3);this.next=new Int32Array(this.count);
  const hh=h*h;let rest=0;
  for(let x=-3;x<=3;x++)for(let y=-3;y<=3;y++)for(let z=-3;z<=3;z++){const q=(x*x+y*y+z*z)*spacing*spacing/hh;if(q<1)rest+=(1-q)**3;}
  this.rest=rest;this.invH2=1/hh;
 }
 random(){this.seed=(Math.imul(this.seed,1664525)+1013904223)>>>0;return this.seed/4294967296;}
 cell(x){return clamp(Math.floor((x+2.4)/this.h)+1,1,this.side-2);}
 grid(){const {head,next,p,count,side}=this;head.fill(-1);for(let i=0;i<count;i++){const a=i*3,c=this.cell(p[a])+side*(this.cell(p[a+1])+side*this.cell(p[a+2]));next[i]=head[c];head[c]=i;}}
 // Loop visits each nearby cell once. No allocations per particle.
 neighbors(i,visit){const {p,head,next,side,invH2}=this,a=i*3,x=p[a],y=p[a+1],z=p[a+2],cx=this.cell(x),cy=this.cell(y),cz=this.cell(z);
  for(let dz=-1;dz<=1;dz++)for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
   let j=head[cx+dx+side*(cy+dy+side*(cz+dz))];while(j>=0){if(j!==i){const b=j*3,rx=x-p[b],ry=y-p[b+1],rz=z-p[b+2],q=(rx*rx+ry*ry+rz*rz)*invH2;if(q<1&&q>1e-10)visit(j,b,rx,ry,rz,q);}j=next[j];}
  }
 }
 reset(){this.p.set(this.initial);this.v.fill(0);this.time=0;}
 splash(x=0,y=0,z=0,strength=1.6){if(![x,y,z,strength].every(Number.isFinite))return;for(let i=0;i<this.p.length;i+=3){const dx=this.p[i]-x,dy=this.p[i+1]-y,dz=this.p[i+2]-z,r=Math.hypot(dx,dy,dz)+.09;const s=clamp(strength,0,3)*Math.exp(-r*r*.85)/r;this.v[i]+=dx*s;this.v[i+1]+=dy*s;this.v[i+2]+=dz*s;}}
 step(dt=1/45){
  if(!Number.isFinite(dt)||dt<=0)return;dt=Math.min(dt,1/30);this.time+=dt;
  const {p,v,old,delta,lambdas,count,rest,invH2}=this,t=this.time;
  old.set(p);
  // Zero-gravity contained water with a slow changing body force.
  for(let a=0;a<p.length;a+=3){const x=p[a],y=p[a+1],z=p[a+2];
   if(this.basin){
    // A level rectangular basin with periodically changing lateral force.
    // Gravity, density projection and impenetrable walls create real slosh.
    v[a]=(v[a]+dt*(3.9*Math.sin(t*1.65)+.28*Math.sin(t*2.7+z*5)))*.993;
    v[a+1]=(v[a+1]-3.8*dt)*.994;v[a+2]=(v[a+2]+dt*(-z*.32+.12*Math.cos(t*2+x*4)))*.994;
   }else{
   const r=Math.hypot(x,y,z),c=.9+Math.max(0,r-.78)*9;
   v[a]=(v[a]+dt*(-x*c+.58*Math.sin(t*1.6+z*3)-.4*y))* .995;
   v[a+1]=(v[a+1]+dt*(-y*c+.46*Math.sin(t*1.3+x*3)+.4*x))* .995;
   v[a+2]=(v[a+2]+dt*(-z*c+.57*Math.cos(t*1.8+y*3)))* .995;
   }
   p[a]+=v[a]*dt;p[a+1]+=v[a+1]*dt;p[a+2]+=v[a+2]*dt;
  }
  for(let iteration=0;iteration<this.iterations;iteration++){
   this.grid();
   for(let i=0;i<count;i++){let rho=1,gx=0,gy=0,gz=0,gs=0;
    this.neighbors(i,(_j,_b,x,y,z,q)=>{const k=1-q;rho+=k*k*k;const f=-6*k*k*invH2/rest,a=x*f,b=y*f,c=z*f;gx+=a;gy+=b;gz+=c;gs+=a*a+b*b+c*c;});
    // Free surface: constrain compression only rather than forcing isolated
    // droplets to have full interior density.
    lambdas[i]=-Math.max(0,rho/rest-1)/(gs+gx*gx+gy*gy+gz*gz+2);
   }
   for(let i=0;i<count;i++){let dx=0,dy=0,dz=0;
    this.neighbors(i,(j,_b,x,y,z,q)=>{const k=1-q;const tensile=-.00025*(k/.91)**4;const f=(lambdas[i]+lambdas[j]+tensile)*(-6*k*k*invH2/rest);dx+=f*x;dy+=f*y;dz+=f*z;});
    const a=i*3,s=Math.min(1,.025/(Math.hypot(dx,dy,dz)||1));delta[a]=dx*s;delta[a+1]=dy*s;delta[a+2]=dz*s;
   }
   for(let a=0;a<p.length;a++){const axis=a%3;
    const lower=this.basin?[-1.37,-.36,-.365][axis]:-1.9,upper=this.basin?[1.37,.83,.365][axis]:1.9;
    p[a]=clamp(p[a]+delta[a],lower,upper);
   }
  }
  for(let a=0;a<p.length;a++)v[a]=clamp((p[a]-old[a])/dt,-3.5,3.5);
  this.grid();
  for(let i=0;i<count;i++){const a=i*3;let x=0,y=0,z=0,w=0;
   this.neighbors(i,(_j,b,_x,_y,_z,q)=>{const k=(1-q)**3;x+=(v[b]-v[a])*k;y+=(v[b+1]-v[a+1])*k;z+=(v[b+2]-v[a+2])*k;w+=k;});
   const s=.13/Math.max(1,w);delta[a]=x*s;delta[a+1]=y*s;delta[a+2]=z*s;
  }
  for(let a=0;a<v.length;a++)v[a]+=delta[a];
 }
}
