const ctx=canvas.getContext('2d',{alpha:true}),sin=Math.sin,cos=Math.cos;
 let bitmap,depths;
 const smooth=t=>(t=clamp(t,0,1),t*t*(3-2*t));
 function draw(){
 const cw=canvas.clientWidth,ch=canvas.clientHeight,s=Math.min(devicePixelRatio||1,900/Math.max(cw,ch));
 const nw=Math.round(cw*s),nh=Math.round(ch*s);
 if(nw!==w||nh!==h){canvas.width=w=nw;canvas.height=h=nh;bitmap=ctx.createImageData(w,h);depths=new Float32Array(w*h)}
 const focal=focalBase*Math.min(740,cw*.94,ch*.86)/ch,dockOffset=-1+2*(ch<=420?48:cw<=700?67:94)/ch;
 screenMetrics={width:cw,height:ch,focal,zoom,yaw:viewYaw,pitch:viewPitch,dockOffset};
 const pix=bitmap.data,cy=cos(viewYaw),sy=sin(viewYaw),cp=cos(viewPitch),sp=sin(viewPitch),v=voxelAlpha>.005?voxelTarget(wanted):null;
 pix.fill(0);depths.fill(100);
 const cubes=[];
 for(let j=0;j<(v?v.leaders.length:n);j++){
 const i=v?v.leaders[j]:j,k=3*i,x=positions[k],y=positions[k+1],z=positions[k+2],d=1-lift[i],u=x*sy+z*cy,Z=zoom-u*cp-y*sp,S=h*.5*focal/Z;
 let X=w*.5+(x*cy-z*sy)*S,Y=h*.5*(1-dockOffset*d)-(y*cp-u*sp)*S;
 const dx=(2*X-w-hover.x*w)/h,dy=1-2*Y/h-hover.y,dist=Math.sqrt(dx*dx+dy*dy)||.001,react=hover.strength*(1-smooth(dist/clamp(64/ch,.055,.2))),push=react*(v?.01:.015+.003*sin(dist*100-time*10))/dist;
 X+=(dx*push*h+grab.x*grab.weights[i]*w)*.5;Y-=(dy*push+grab.y*grab.weights[i])*h*.5;
 const g=2*clamp(.5+(v?x*.49+y*.32:y*.45+x*(.34+.08*d)+.13*sin(i*.051+time*.25)),0,1),a=g<1?0:1,t=g-a;
 const color=c=>255*((hues[a][c]*(1-t)+hues[a+1][c]*t)*(1-activityAmount*.5)+activityTint[c]*activityAmount*.5);
 let R=color(0),G=color(1),B=color(2);
 if(v){cubes.push({X,Y,Z,S,R,G,B,L:(.80+.20*sin(x*29+y*15+z*44))*clamp(.85+z*.15,.62,1)+.2*react});continue}
 const r=.5*clamp((4.15+1.9*d)*h/650*5.9/Z*(.91+.13*sin(i*2.39996)+.025*sin(i*.8+time*1.7)),1.9,8.2);
 const shade=.54+.46*clamp(.74+z*.32+y*.2,.36,1);
 for(let py=Math.max(0,Math.floor(Y-r));py<=Math.min(h-1,Y+r);py++)for(let px=Math.max(0,Math.floor(X-r));px<=Math.min(w-1,X+r);px++){
 const m=py*w+px;if(depths[m]<Z)continue;
 const nx=(px+.5-X)/r,ny=(Y-py-.5)/r,q=nx*nx+ny*ny;if(q>=1)continue;
 const nz=Math.sqrt(1-q),rad=Math.sqrt(q),diff=Math.max(0,(-.43*nx+.60*ny+.76*nz)/1.059),soft=Math.max(0,(-.30*nx+.42*ny+nz)/1.125)**12,wet=Math.max(0,(-.38*nx+.48*ny+nz)/1.173)**38;
 const b=(.24+.76*diff)*shade,l=255*(.16*soft+.11*(1-nz)**3),f=148*wet+58*react,e=1-.27*smooth((rad-.7)/.3);
 pix[4*m]=(R*b+.55*l+f)*e;pix[4*m+1]=(G*b+.8*l+.97*f)*e;pix[4*m+2]=(B*b+l+.91*f)*e;pix[4*m+3]=255*(1-smooth((rad-.8)*5))*(.88+.1*d);depths[m]=Z;
 }}
 ctx.putImageData(bitmap,0,0);
 if(v){ctx.globalAlpha=voxelAlpha;
 for(const {X,Y,Z,S,R,G,B,L} of cubes.sort((a,b)=>b.Z-a.Z)){
 const r=v.spacing*.44*S,C=cos(viewYaw-.261799),T=sin(viewYaw-.261799),pts=[];
 for(let i=0;i<8;i++){let x=i&1?r:-r,y=i&2?r:-r,z=i&4?r:-r;pts.push([X+x*C-z*T,Y-y*cp+(x*T+z*C)*sp])}
 function face(ids,b){ctx.fillStyle='rgb('+[R,G,B].map(c=>Math.round(c*b*L)).join(',')+')';ctx.beginPath();for(let i of ids)ctx.lineTo(...pts[i]);ctx.closePath();ctx.fill()}
 face(T<0?[0,2,6,4]:[1,3,7,5],.48);face(sp>0?[2,3,7,6]:[0,1,5,4],1.1);face([4,5,7,6],.86)
 }ctx.globalAlpha=1}
 }

