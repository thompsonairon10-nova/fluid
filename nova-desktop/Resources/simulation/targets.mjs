// Deterministic volumetric targets for the local, explicit shape vocabulary.
// These are particle distributions, not copies of installed applications.
const tau=Math.PI*2;
const sq=x=>x*x;
const ball=(x,y,z,a,b,c,rx,ry=rx,rz=rx)=>sq((x-a)/rx)+sq((y-b)/ry)+sq((z-c)/rz)<=1;
const box=(x,y,z,a,b,c,rx,ry,rz)=>Math.abs(x-a)<=rx&&Math.abs(y-b)<=ry&&Math.abs(z-c)<=rz;
const ring=(x,y,z,a,b,r,w)=>sq(Math.hypot(x-a,y-b)-r)+z*z<w*w;
function inside(id,x,y,z){
 const a=Math.atan2(y,x),r=Math.hypot(x,y);
 switch(id){
 case 1:return ball(x,y,z,0,0,0,.78);
 case 3:return [-.63,-.21,.21,.63].some((c,i)=>box(x,y,z,c,-.58+(i+1)*.17,0,.14,(i+1)*.17,.16));
 case 4:return Math.abs(z)<.24&&(x*x+y*y-.50)**3-x*x*y*y*y<0;
 case 5:return Math.abs(z)<.20&&r<.55+.30*Math.cos(5*(a-Math.PI/2));
 case 6:return box(x,y,z,0,0,0,.56,.56,.56);
 case 7:return Math.abs(x)+Math.abs(y)+Math.abs(z)<1.02;
 case 8:return ring(x,y,z,0,0,.61,.17);
 case 9:return ring(x,y,z,-.41,0,.40,.13)||ring(x,y,z,.41,0,.40,.13);
 case 10:return y>-.66&&y<.79&&Math.max(Math.abs(x),Math.abs(z))<.62*(.79-y)/1.45;
 case 11:return ball(x,y,z,0,-.19,0,.55,.56,.49)||ball(x,y,z,0,.22,0,.29,.54,.26);
 case 12:return Math.abs(z)<.18&&r<.53+.20*Math.cos(6*a);
 case 13:return ball(x,y,z,0,0,0,.74)&&!ball(x,y,z,.35,.21,0,.66);
 case 14:return box(x,y,z,0,-.23,0,.57,.43,.38)||(y>.20&&y<.77&&Math.abs(x)<.65*(.77-y)/.57&&Math.abs(z)<.46);
 case 15:return box(x,y,z,0,-.43,0,.11,.36,.12)||ball(x,y,z,0,.23,0,.58,.52,.42);
 case 16:return box(x,y,z,0,-.14,0,.85,.20,.32)||ball(x,y,z,-.05,.15,0,.52,.28,.32)||[-.53,.53].some(cx=>[-.33,.33].some(cz=>ball(x,y,z,cx,-.35,cz,.19,.19,.12)));
 case 17:return ball(x,y,z,0,.60,0,.20)||ball(x,y,z,0,.07,0,.28,.36,.18)||[-1,1].some(s=>ball(x,y,z,s*.34,.04,0,.12,.34,.12)||ball(x,y,z,s*.15,-.48,0,.13,.35,.13));
 case 19:return (r>.36&&r<.79&&Math.abs(z)<.16&&Math.abs(Math.sin(1.5*a+.55))>.085)||ball(x,y,z,0,0,0,.29,.29,.17);
 case 20:return box(x,y,z,0,0,0,.81,.56,.14)&&(!box(x,y,z,0,-.09,0,.67,.35,.3));
 case 21:return box(x,y,z,0,-.10,0,.76,.44,.12)||box(x,y,z,-.44,.43,0,.27,.12,.12);
 case 22:return box(x,y,z,0,0,0,.48,.74,.13)&&!box(x,y,z,0,.43,.14,.36,.16,.08)||[-1,0,1].some(cx=>[0,1,2,3].some(k=>box(x,y,z,cx*.25,.13-k*.2,.19,.08,.065,.06)));
 case 23:return box(x,y,z,0,0,0,.53,.75,.09)&&x+y<.99;
 case 24:return (box(x,y,z,0,0,0,.78,.52,.14)&&!box(x,y,z,0,0,0,.65,.39,.3))||(Math.abs(Math.abs(y)-(.20-Math.abs(x+.30)))<.035&&x>-.50&&x<-.10&&Math.abs(z)<.08)||(box(x,y,z,.17,-.20,0,.24,.04,.08));
 case 25:return box(x,y,z,0,0,0,.60,.60,.15)&&!box(x,y,z,0,0,.17,.38,.38,.12);
 case 26:return box(x,y,z,0,0,0,.79,.48,.13)&&(Math.abs(y-.35+Math.abs(x)*.65)>.045||z<.045);
 case 27:return ball(x,y,z,-.30,-.53,0,.33,.21,.13)||box(x,y,z,-.03,.05,0,.065,.56,.10)||box(x,y,z,.23,.58,0,.29,.08,.09);
 case 28:return box(x,y,z,0,-.05,0,.76,.40,.17)||box(x,y,z,-.18,.42,0,.24,.10,.15)||ring(x,y,z-.22,0,-.02,.28,.10);
 case 29:return box(x,y,z,0,-.08,0,.59,.61,.12)||[-.31,.31].some(cx=>box(x,y,z,cx,.62,0,.065,.16,.12));
 case 32:return Math.abs(z)<.17&&r>.31&&(r<.60||r<.82&&Math.cos(8*a)>.42);
 default:return ball(x,y,z,0,0,0,.78);
 }
}
const random=seed=>()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
export function makeTarget(id,n){
 if(!Number.isInteger(n)||n<1||n>12000)throw Error('Invalid particle count');
 const rng=random(893+id*317),p=new Float32Array(n*3);let i=0,tries=0;
 while(i<n&&tries++<n*900){const x=(rng()-.5)*1.92,y=(rng()-.5)*1.92,z=(rng()-.5)*1.92;if(inside(id,x,y,z)){p.set([x,y,z],i*3);i++;}}
 // The bounds and sampling cap also prevent pathological arbitrary inputs.
 if(i<n)throw Error('Particle shape too sparse');
 return p;
}
export function mouthTarget(n){
 const rng=random(137),p=new Float32Array(n*3);
 for(let i=0;i<n;i++){const a=i*3,x=(rng()-.5)*2,sign=i%2===0?-1:1,theta=rng()*tau,s=Math.sqrt(rng());p.set([x,sign,s*Math.cos(theta)],a);p[a+2]=s*Math.sin(theta);}
 return p;
}
export function poseMouth(source,out,width,opening){
 const w=.66+Math.max(0,Math.min(1,(width-.08)/.21))*.35,gap=.012+Math.max(0,Math.min(1,(opening-.007)/.118))*.24;
 for(let a=0;a<source.length;a+=3){const x=source[a],sign=source[a+1],taper=Math.sqrt(Math.max(0,1-x*x)),theta=(Math.abs(x)-.32)/.27;
 // Two actual particle lips, tapered to shared corners; no surrounding sphere.
 const radius=(sign>0?.106+.055*Math.exp(-theta*theta):.15)*taper;
 const angle=(a/3)*2.399963;
 out[a]=x*w;out[a+1]=sign*(gap+radius*.95)*taper+radius*source[a+2];out[a+2]=.12*(1-x*x)+radius*Math.sin(angle);
 }
 return out;
}
export function textTarget(text,n,documentRef=document,{maxFont=120,fit=600}={}){
 const clean=String(text).trim().slice(0,28);if(!clean)throw Error('Empty visual text');
 const canvas=documentRef.createElement('canvas');canvas.width=640;canvas.height=220;const ctx=canvas.getContext('2d');if(!ctx)throw Error('Text rasterization unavailable');
 ctx.font='700 '+maxFont+'px system-ui, sans-serif';const size=Math.max(30,Math.min(maxFont,Math.floor(maxFont*fit/Math.max(1,ctx.measureText(clean).width))));
 ctx.font='700 '+size+'px system-ui, sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='white';ctx.fillText(clean,320,110);
 const data=ctx.getImageData(0,0,640,220).data,points=[];
 for(let y=0;y<220;y+=2)for(let x=0;x<640;x+=2)if(data[(y*640+x)*4+3]>128)points.push([(x-320)/310,(110-y)/310]);
 if(!points.length)throw Error('Text has no visible glyphs');
 const rng=random(543),out=new Float32Array(n*3);for(let i=0;i<n;i++){const p=points[Math.floor(rng()*points.length)];out.set([p[0]+(rng()-.5)*.007,p[1]+(rng()-.5)*.007,(rng()-.5)*.06],i*3);}
 return out;
}
// Recognize words already supported by the visual vocabulary. No network call.
const concepts={heart:4,star:5,cube:6,box:6,diamond:7,ring:8,infinity:9,pyramid:10,droplet:11,flower:12,moon:13,house:14,tree:15,car:16,person:17,chrome:19,browser:20,settings:32,gear:32,folder:21,calculator:22,document:23,terminal:24,app:25,mail:26,music:27,camera:28,calendar:29,chart:3,graph:3,planet:1,sphere:1,earth:1,world:1};
export function spokenConcept(word){return concepts[String(word??'').toLowerCase().replace(/[^a-z]/g,'')]??null;}

export function novaTarget(n,documentRef=document){return textTarget('NOVA',n,documentRef,{maxFont:190,fit:590});}
