const vert='attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
const frag=`precision highp float;
uniform vec2 res;uniform float time,form,nextForm,formBlend,voice,motion,lip;
uniform vec2 mouth;
uniform vec2 camera;
float ell(vec3 p,vec3 r){float k0=length(p/r),k1=length(p/(r*r));return k0*(k0-1.)/max(k1,.0001);}
float sm(float a,float b,float k){float h=clamp(.5+.5*(b-a)/k,0.,1.);return mix(b,a,h)-k*h*(1.-h);}
// Smooth-union surfaces preserve the visual impression of cohesive, flowing water.
float sphere(vec3 p,float r){return length(p)-r;}
// A moving 3D water surface, built from variable-thickness swirling sheets,
// rounded liquid filaments and droplets. The central opening is real geometry.
// All positions and local radii vary continuously, giving depth from every angle.
vec3 turnX(vec3 v,float a){float c=cos(a),s=sin(a);return vec3(v.x,c*v.y-s*v.z,s*v.y+c*v.z);}
vec3 turnY(vec3 v,float a){float c=cos(a),s=sin(a);return vec3(c*v.x+s*v.z,v.y,-s*v.x+c*v.z);}
float waveRing(vec3 q,float t,float radius,float width,float depth,float phase){
 float a=atan(q.y,q.x);
 float r=radius+.060*sin(3.*a+t*.72+phase)+.032*cos(5.*a-t*.98);
 float z=.13*sin(2.*a+t*.85+phase)+.055*cos(3.*a-t*.88);
 float thickness=width*(.76+.24*sin(3.*a+t*1.3+phase))+.025*sin(5.*a-t*.9);
 vec2 v=vec2((length(q.xy)-r), (q.z-z)*depth);
 return length(v)-max(.022,thickness);
}
float fluidBody(vec3 p){
 float t=time*motion;
 // A free-floating, continuously reshaping mass with split surface lobes.
 // The central volume stretches and recombines rather than spinning a rigid ring.
 vec3 q=turnX(turnY(p,.16+.16*sin(t*.58)),.23*sin(t*.66));
 float core=ell(q-vec3(.07*sin(t*.83),-.08+.08*cos(t*.62),.03),vec3(.46+.07*sin(t*.77),.47+.08*cos(t*.69),.31));
 vec3 c1=vec3(.35*cos(t*.76+.7),.37*sin(t*.89+.6),.15*sin(t*.52));
 vec3 c2=vec3(-.36*cos(t*.65-.9),.27*sin(t*.71-1.7),-.13*cos(t*.62));
 vec3 c3=vec3(.23*sin(t*.72),.41+.10*sin(t*.91),.14*cos(t*.67));
 float mass=sm(core,ell(q-c1,vec3(.29,.20,.23)),.14);
 mass=sm(mass,ell(q-c2,vec3(.22,.32,.18)),.17);
 mass=sm(mass,ell(q-c3,vec3(.16,.27,.18)),.10);
 // An off-axis thin curved water sheet curls from the main mass and tears into droplets.
 vec3 r=turnY(turnX(q,-.44),-.32);
 float a=atan(r.y,r.x);
 float stream=waveRing(r,t,.64,.068,1.24,.9);
 stream=max(stream,(cos(a-t*.37+1.9)-.22)*.40);
 mass=sm(mass,stream,.09);
 float ripple=.014*sin(q.x*13.+q.y*7.+t*1.7)*sin(q.z*11.-t*1.4);
 ripple+=.005*sin(q.x*27.+q.y*11.-t)*sin(q.z*20.+t*.8);
 return mass+ripple;
}
float body(vec3 p){
 float t=time*motion;
 float result=fluidBody(p);
 if(length(p)>.55){
  for(int i=0;i<8;i++){
   float fi=float(i),phase=fi*2.399963+t*(.31+.032*fi);
   float radius=.77+.10*sin(fi*3.13+t*.43)+.11*cos(fi*.7+t*.32);
   vec3 center=turnX(vec3(radius*cos(phase),radius*sin(phase),.29*sin(phase*1.7+fi)),.45);
   float r=.026+.034*pow(.5+.5*sin(fi*1.93+t*.65),1.5);
   result=min(result,sphere(p-center,r));
  }
 }
 return result;
}
// When speaking, the entire volume is replaced by the two articulated liquid
// lips. No face, surrounding sheet, or stray droplets remain at full morph.
float fullMouth(vec3 p){
 float t=time*motion;
 float wide=clamp((mouth.x-.08)/.21,0.,1.);
 float w=mix(.55,.99,wide);
 float q=clamp(p.x/w,-1.,1.);
 float taper=sqrt(max(0.,1.-q*q));
 float opening=clamp((mouth.y-.007)/.118,0.,1.);
 float gap=mix(.004,.235,opening)*taper;
 float cupid=exp(-pow((abs(q)-.32)/.27,2.));
 float upperR=.105+.055*cupid+.035*(1.-wide);
 float lowerR=.14+.025*(1.-wide);
 // The lip corners taper and converge. The upper peaks form a Cupid's bow;
 // the lower lip is rounder, with a slight forward pout for O and U.
 float crease=.026*q*q-.022*(1.-cupid)*taper;
 float yUpper=crease+gap+upperR*taper*.91;
 float yLower=crease-gap-lowerR*taper*.91;
 float zCurve=.12*(1.-q*q)+.065*(1.-wide);
 vec3 u=p-vec3(0.,yUpper,zCurve);
 vec3 l=p-vec3(0.,yLower,zCurve+.025);
 float top=ell(u,vec3(w,upperR,.18+.045*(1.-wide)));
 float bottom=ell(l,vec3(w,lowerR,.20+.045*(1.-wide)));
 float lips=sm(top,bottom,.013);
 // Small moving ripples across the lips, preserving the actual open cavity.
 return lips+.0035*sin(p.x*27.+t*1.7)*sin(p.y*23.-t*1.3)*sin(p.z*19.+t*.9);
}
float scene(vec3 p){
 float morph=smoothstep(.015,.96,lip);
 if(morph>=.9999)return fullMouth(p);
 if(morph<=.0001)return body(p);
 // Interpolate whole surfaces, rather than stamping lips over a water blob.
 return mix(body(p),fullMouth(p),morph);
}
// Four-tap SDF normal. Entry/exit ray tracing uses an IOR of 1.333 for water.
vec3 norm(vec3 p){
 const float e=.0024;
 vec3 a=vec3(1.,-1.,-1.),b=vec3(-1.,-1.,1.),c=vec3(-1.,1.,-1.),d=vec3(1.,1.,1.);
 return normalize(a*scene(p+e*a)+b*scene(p+e*b)+c*scene(p+e*c)+d*scene(p+e*d));
}
float boxLight(vec3 r,vec3 axis,vec2 size){
 vec3 up=normalize(cross(axis,vec3(.02,0.,1.)));
 vec3 right=normalize(cross(up,axis));
 float z=max(.001,dot(r,axis));
 vec2 uv=abs(vec2(dot(r,right),dot(r,up))/z);
 return (1.-smoothstep(size.x*.78,size.x*1.15,uv.x))*(1.-smoothstep(size.y*.78,size.y*1.15,uv.y))*step(.2,z);
}
vec3 environment(vec3 r){
 // A procedural studio: broad white softboxes, a subtle cool fill and dark surroundings.
 vec3 grad=mix(vec3(.003,.009,.013),vec3(.13,.22,.28),smoothstep(-.8,.95,r.y));
 float key=boxLight(r,normalize(vec3(-.63,.55,.55)),vec2(.24,.65));
 float rim=boxLight(r,normalize(vec3(.74,.22,-.34)),vec2(.16,.80));
 float top=boxLight(r,normalize(vec3(.04,.93,-.12)),vec2(.64,.38));
 float thin=boxLight(r,normalize(vec3(-.19,-.37,-.89)),vec2(.12,.66));
 return grad+key*vec3(1.9,2.2,2.4)+rim*vec3(.85,1.4,1.62)+top*vec3(.65,.83,.93)+thin*vec3(.34,.46,.55);
}
vec3 background(vec2 q){
 float pool=exp(-1.1*dot(q,q));
 float strip=exp(-pow((q.x+.55+.22*q.y)/.12,2.))*smoothstep(-1.6,-.6,q.y)*(1.-smoothstep(.5,1.8,q.y));
 float strip2=exp(-pow((q.x-.64-.16*q.y)/.095,2.))*exp(-.62*q.y*q.y);
 float softbox=exp(-pow((q.x-.62+.16*q.y)/.50,2.)-pow((q.y-.60)/1.25,2.));
 return vec3(.003,.007,.010)+pool*vec3(.018,.047,.067)+strip*vec3(.43,.69,.78)+strip2*vec3(.20,.42,.52)+softbox*vec3(.07,.16,.22);
}
vec3 tonemap(vec3 x){
 // Filmic exposure keeps small HDR glints bright without clipping the water body.
 x=max(x*1.38,vec3(0.));
 return pow(clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.),vec3(.78));
}
vec3 rotY(vec3 v,float a){float c=cos(a),s=sin(a);return vec3(c*v.x+s*v.z,v.y,-s*v.x+c*v.z);}
vec3 rotX(vec3 v,float a){float c=cos(a),s=sin(a);return vec3(v.x,c*v.y-s*v.z,s*v.y+c*v.z);}
vec3 orbit(vec3 v){return rotY(rotX(v,camera.y),camera.x);}
void main(){
 vec2 uv=(gl_FragCoord.xy-.5*res)/res.y;
 vec3 ro=orbit(vec3(0.,0.,3.25)),rd=orbit(normalize(vec3(uv*2.35,-2.5)));
 float rayProj=dot(ro,rd);
 float disc=rayProj*rayProj-dot(ro,ro)+1.36*1.36;
 if(disc<0.){gl_FragColor=vec4(0.);return;}
 float dst=max(0.,-rayProj-sqrt(disc)),hit=0.;vec3 p=ro;
 float rayEnd=-rayProj+sqrt(disc);
 for(int i=0;i<64;i++){p=ro+rd*dst;float d=scene(p);if(d<.0024){hit=1.;break;}dst+=max(d*.73,.0025);if(dst>rayEnd)break;}
 if(hit<.5){gl_FragColor=vec4(0.);return;}
 vec3 n=norm(p);
 float cosine=clamp(dot(-rd,n),0.,1.);
 // Schlick Fresnel: water reflects little head-on and strongly at grazing angles.
 float fresnel=.0204+.9796*pow(1.-cosine,5.);
 vec3 reflected=environment(reflect(rd,n));
 vec3 inside=refract(rd,n,1./1.333);
 vec3 exitPoint=p+inside*.012;float thickness=.012;bool found=false;
 // Trace the interior distance to the second interface; bounded for mobile GPUs.
 for(int i=0;i<24;i++){
   float d=scene(exitPoint);
   if(d>-.0015&&thickness>.033){found=true;break;}
   float stepSize=clamp(-d*.75,.013,.19);
   exitPoint+=inside*stepSize;thickness+=stepSize;
   if(thickness>2.4)break;
 }
 vec3 transmitted=inside;
 float internalReflect=0.;vec3 internalColor=vec3(0.);
 if(found){
   vec3 exitNormal=norm(exitPoint);
   vec3 bent=refract(inside,-exitNormal,1.333);
   float cosExit=clamp(dot(inside,exitNormal),0.,1.);
   float discriminant=1.-1.333*1.333*(1.-cosExit*cosExit);
   internalReflect=1.-smoothstep(-.10,.10,discriminant);
   internalColor=environment(reflect(inside,-exitNormal))*.22;
   if(dot(bent,bent)>.001)transmitted=bent;
 }
 vec3 exitCamera=rotX(rotY(exitPoint,-camera.x),-camera.y);
 vec3 rayCamera=rotX(rotY(transmitted,-camera.x),-camera.y);
 float distanceToBackdrop=max(.0,(-1.45-exitCamera.z)/min(-.10,rayCamera.z));
 vec2 refractedXY=exitCamera.xy+rayCamera.xy*min(distanceToBackdrop,3.);
 vec3 backdrop=background(refractedXY);
 // Gentle absorption and natural, broad volume scattering rather than neon stripes.
 vec3 absorption=exp(-max(.0,thickness)*vec3(.32,.065,.012));
 vec3 transmission=backdrop*absorption+vec3(.002,.009,.018)*(1.-exp(-thickness*.7));
 // Internal caustic-like highlights are driven by interface curvature and transmitted ray.
 float focus=pow(max(0.,dot(transmitted,normalize(vec3(-.20,.48,-.85)))),23.);
 float lightPatch=boxLight(transmitted,normalize(vec3(-.44,.60,-.66)),vec2(.24,.45));
 transmission+=vec3(.20,.42,.54)*focus+lightPatch*vec3(.09,.19,.25);
 transmission=mix(transmission,internalColor,internalReflect);
 vec3 col=mix(transmission,reflected,fresnel);
 // The light path at shallow angles includes a soft internal reflection from the back surface.
 col+=reflected*.009;
 // Crisp microfacet glints along curved water surfaces.
 float spec=pow(max(0.,dot(n,normalize(vec3(-.6,.64,.48)))),94.);
 col+=spec*vec3(.85,1.05,1.22);
 float edge=pow(1.-cosine,6.);
 col+=edge*vec3(.055,.125,.18);

 col+=voice*.025*vec3(.12,.43,.55);
 // Slightly translucent against the UI; the ray-traced background is the main transmission.
 gl_FragColor=vec4(tonemap(col),.78+.22*fresnel);
}

`;
// Preset forms use a lower-cost optical approximation, keeping interaction responsive.
const shapeFrag=`precision highp float;
uniform vec2 res;uniform float time,form,nextForm,formBlend,voice,motion,lip;
uniform vec2 mouth;
uniform vec2 camera;
float ell(vec3 p,vec3 r){float k0=length(p/r),k1=length(p/(r*r));return k0*(k0-1.)/max(k1,.0001);}
float sm(float a,float b,float k){float h=clamp(.5+.5*(b-a)/k,0.,1.);return mix(b,a,h)-k*h*(1.-h);}
// Smooth-union surfaces preserve the visual impression of cohesive, flowing water.
float sphere(vec3 p,float r){return length(p)-r;}
// A moving 3D water surface, built from variable-thickness swirling sheets,
// rounded liquid filaments and droplets. The central opening is real geometry.
// All positions and local radii vary continuously, giving depth from every angle.
vec3 turnX(vec3 v,float a){float c=cos(a),s=sin(a);return vec3(v.x,c*v.y-s*v.z,s*v.y+c*v.z);}
vec3 turnY(vec3 v,float a){float c=cos(a),s=sin(a);return vec3(c*v.x+s*v.z,v.y,-s*v.x+c*v.z);}
float waveRing(vec3 q,float t,float radius,float width,float depth,float phase){
 float a=atan(q.y,q.x);
 float r=radius+.060*sin(3.*a+t*.72+phase)+.032*cos(5.*a-t*.98);
 float z=.13*sin(2.*a+t*.85+phase)+.055*cos(3.*a-t*.88);
 float thickness=width*(.76+.24*sin(3.*a+t*1.3+phase))+.025*sin(5.*a-t*.9);
 vec2 v=vec2((length(q.xy)-r), (q.z-z)*depth);
 return length(v)-max(.022,thickness);
}
float fluidBody(vec3 p){
 float t=time*motion;
 // Two oblique, twisting bands. Neither is a flat sprite or a ring texture.
 vec3 q=turnX(turnY(p,.27+.14*sin(t*.64)),.45+.10*sin(t*.93));
 float a=atan(q.y,q.x);
 float sheet=waveRing(q,t,.52,.158,1.53,.3);
 // Taper the trailing region into a delicate ribbon.
 float taper=pow(.5+.5*cos(a-t*.76+1.8),5.);
 sheet+=.075*taper;
 float flow=waveRing(turnY(turnX(p,-.63),-.50),t+1.5,.68,.067,1.1,2.4);
 float b=atan(p.y,p.x);
 // Open-ended stream, curling around the main body and changing position.
 flow=max(flow,(cos(b-t*.46+.7)-.78)*.20);
 float fluid=sm(sheet,flow,.10);
 vec3 side1=vec3(.44*cos(t*.78+1.2),.44*sin(t*.78+1.2),.15*sin(t*.9));
 vec3 side2=vec3(.50*cos(t*.59-1.1),.50*sin(t*.59-1.1),-.15*cos(t*.71));
 fluid=sm(fluid,ell(p-side1,vec3(.22,.26,.16)),.12);
 fluid=sm(fluid,ell(p-side2,vec3(.21,.22,.20)),.10);
 fluid+=.009*sin(p.x*21.+t*1.45)*sin(p.y*16.-t*1.3)*sin(p.z*17.+t*.8);
 return fluid;
}
float roundBox(vec3 p,vec3 r,float smoothness){
 vec3 q=abs(p)-r;return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.)-smoothness;
}
float extrusion(float profile,float z,float depth){vec2 q=vec2(profile,abs(z)-depth);return length(max(q,0.))+min(max(q.x,q.y),0.)-.025;}
float torus(vec3 p,float major,float minor){return length(vec2(length(p.xy)-major,p.z))-minor;}
float shape(vec3 p,float id){
 float t=time*motion;
 vec3 q=p;
 q.x+=.012*sin(p.y*9.+t*1.2)*sin(p.z*4.+t*.8);
 q.y+=.012*sin(p.x*8.-t*1.1)*sin(p.z*8.+t*.6);
 if(id<1.5)return ell(q,vec3(.72,.72,.64));
 if(id<2.5){
  float result=fluidBody(p);
  return result;
 }
 if(id<3.5){
  float d=roundBox(q-vec3(-.48,-.30,0.),vec3(.12,.34,.19),.045);
  d=sm(d,roundBox(q-vec3(-.16,-.15,0.),vec3(.12,.49,.19),.045),.03);
  d=sm(d,roundBox(q-vec3(.16,.0,0.),vec3(.12,.64,.19),.045),.03);
  return sm(d,roundBox(q-vec3(.48,.15,0.),vec3(.12,.79,.19),.045),.03);
 }
 if(id<4.5){
  // Heart silhouette using a round upper lobe and tapering lower edges.
  vec2 h=vec2(abs(q.x),q.y+.60)/1.20;
  float d=h.y+h.x>1.?length(h-vec2(.25,.75))-.353553:
    sqrt(min(dot(h-vec2(0,1),h-vec2(0,1)),dot(h-.5*max(h.x+h.y,0.),h-.5*max(h.x+h.y,0.))))*sign(h.x-h.y);
  return extrusion(d*1.20,q.z,.19);
 }
 if(id<5.5){
  float a=atan(q.x,q.y),r=length(q.xy);
  float radius=mix(.42,.82,1.-abs(mod(a*5./6.283185+.5,1.)*2.-1.));
  return extrusion((r-radius)*.60,q.z,.16);
 }
 if(id<6.5)return roundBox(q,vec3(.49),.08);
 if(id<7.5)return (abs(q.x)+abs(q.y)+abs(q.z)-.88)/1.732-.03;
 if(id<8.5)return torus(q,.56,.14);
 if(id<9.5)return sm(torus(q-vec3(-.39,0.,0.),.37,.115),torus(q-vec3(.39,0.,0.),.37,.115),.045);
 if(id<10.5){
  float base=-q.y-.57;float slope=max(abs(q.x),abs(q.z))+.53*q.y-.27;
  return max(base,slope*.78)-.025;
 }
 if(id<11.5){
  float bulb=ell(q+vec3(0.,.17,0.),vec3(.56,.49,.47));
  float point=ell(q-vec3(0.,.26,0.),vec3(.25,.51,.23));
  return sm(bulb,point,.24);
 }
 if(id<12.5){
  float a=atan(q.y,q.x);
  float radius=.49+.20*cos(6.*a);
  return extrusion((length(q.xy)-radius)*.67,q.z,.15);
 }
 if(id<13.5)return max(sphere(q,.70),-sphere(q-vec3(.35,.21,.03),.63));
 if(id<14.5){
  float base=roundBox(q+vec3(0.,.20,0.),vec3(.56,.41,.40),.035);
  float roof=max(abs(q.x)+.92*(q.y-.10)-.65,max(-q.y+.16,abs(q.z)-.48));
  return sm(base,roof,.04);
 }
 if(id<15.5){
  float trunk=roundBox(q+vec3(0.,.36,0.),vec3(.10,.34,.12),.04);
  float top=ell(q-vec3(0.,.25,0.),vec3(.56,.47,.43));
  return sm(trunk,top,.09);
 }
 if(id<16.5){
  float shell=roundBox(q+vec3(0.,.11,0.),vec3(.78,.20,.33),.075);
  float cab=roundBox(q-vec3(-.08,.20,0.),vec3(.40,.18,.27),.10);
  float wheels=1.;
  for(int i=0;i<4;i++){
   vec3 c=vec3(i<2?-.50:.50,-.35,mod(float(i),2.)<.5?-.29:.29);
   wheels=min(wheels,ell(q-c,vec3(.17,.17,.10)));
  }
  return sm(sm(shell,cab,.09),wheels,.025);
 }
 // Action forms are full volumetric geometry, not foreground icons.
 if(id>18.5){
  if(id<19.5){ // Chrome: central lens and three separated curved outer sectors.
   float a=atan(q.y,q.x),r=length(q.xy);
   float seam=abs(sin(1.5*a+.53));
   float ring=max(max(r-.76,.34-r),.032-seam*r);
   return sm(extrusion(ring,q.z,.15),ell(q,vec3(.29,.29,.19)),.014);
  }
  if(id<20.5){ // browser window, cut-out content area and header.
   float shell=roundBox(q,vec3(.74,.48,.13),.055);
   float opening=roundBox(q+vec3(0.,.08,0.),vec3(.64,.30,.24),.025);
   float frame=max(shell,-opening);
   float address=roundBox(q-vec3(.13,.35,.17),vec3(.43,.022,.018),.02);
   return sm(frame,address,.018);
  }
  if(id<21.5){ // folder with raised tab and open top.
   float back=roundBox(q-vec3(0.,.02,-.11),vec3(.69,.43,.065),.05);
   float tab=roundBox(q-vec3(-.39,.48,-.11),vec3(.24,.11,.065),.05);
   vec3 front=turnX(q-vec3(0.,-.06,.12),-.18);
   float card=roundBox(front,vec3(.69,.36,.065),.06);
   return sm(sm(back,tab,.05),card,.05);
  }
  if(id<22.5){ // Calculator: real recessed display and raised keypad.
   float base=roundBox(q,vec3(.44,.68,.13),.08);
   float screen=roundBox(q-vec3(0.,.41,.15),vec3(.33,.12,.08),.035);
   float d=max(base,-screen);
   for(int i=0;i<12;i++){
    float x=(mod(float(i),3.)-1.)*.235,y=.13-floor(float(i)/3.)*.20;
    d=sm(d,roundBox(q-vec3(x,y,.17),vec3(.079,.066,.045),.025),.014);
   }
   return d;
  }
  if(id<23.5){ // Document: clipped paper corner and raised rows.
   float paper=max(roundBox(q,vec3(.47,.67,.08),.045),(q.x+q.y-.91)*.7071);
   for(int i=0;i<4;i++)paper=sm(paper,roundBox(q-vec3(-.02,.16-float(i)*.17,.11),vec3(.30,.014,.020),.017),.010);
   return paper;
  }
  if(id<24.5){ // Terminal: open display frame, prompt and cursor.
   float frame=max(roundBox(q,vec3(.71,.47,.12),.05),-roundBox(q,vec3(.59,.35,.24),.035));
   vec3 c=q-vec3(-.28,.10,0.);
   float upper=roundBox(vec3(.707*(c.x+c.y),.707*(c.y-c.x),c.z),vec3(.12,.03,.075),.02);
   c=q-vec3(-.28,-.07,0.);
   float lower=roundBox(vec3(.707*(c.x-c.y),.707*(c.y+c.x),c.z),vec3(.12,.03,.075),.02);
   return min(frame,min(min(upper,lower),roundBox(q-vec3(.12,-.10,0.),vec3(.18,.025,.09),.025)));
  }
  if(id<25.5){ // Unknown application: generic rounded software tile.
   float shell=roundBox(q,vec3(.50,.50,.18),.13);
   float inset=roundBox(q-vec3(0.,.04,.2),vec3(.32,.31,.07),.065);
   return max(shell,-inset);
  }
  if(id<26.5){ // Envelope, engraved fold lines.
   float base=roundBox(q,vec3(.68,.43,.12),.06);
   float fold=abs(q.y-.42+abs(q.x)*.62)-.035;
   return max(base,-max(fold,abs(q.z-.16)-.06));
  }
  if(id<27.5){ // Musical note.
   float note=ell(q+vec3(.30,.41,0.),vec3(.30,.20,.14));
   float stem=roundBox(q-vec3(-.06,.12,0.),vec3(.052,.48,.09),.04);
   float flag=roundBox(q-vec3(.23,.55,0.),vec3(.27,.075,.10),.05);
   return sm(sm(note,stem,.04),flag,.04);
  }
  if(id<28.5){ // Camera with recessed circular lens.
   float base=roundBox(q,vec3(.65,.39,.18),.08);
   float peak=roundBox(q-vec3(-.18,.42,0.),vec3(.20,.08,.15),.04);
   float lens=torus(q-vec3(0.,0.,.23),.26,.085);
   return sm(sm(base,peak,.04),lens,.025);
  }
  // Calendar tile and binder rings.
  float panel=roundBox(q,vec3(.53,.55,.13),.07);
  float bind1=roundBox(q-vec3(-.29,.58,0.),vec3(.055,.12,.11),.035);
  float bind2=roundBox(q-vec3(.29,.58,0.),vec3(.055,.12,.11),.035);
  float d=sm(sm(panel,bind1,.025),bind2,.025);
  for(int i=0;i<9;i++){
   vec3 c=q-vec3((mod(float(i),3.)-1.)*.25,.18-floor(float(i)/3.)*.18,.18);
   d=sm(d,roundBox(c,vec3(.055,.05,.025),.02),.01);
  }
  return d;
 }
 // Stylized standing person, as a real 3D liquid silhouette.
 float head=sphere(q-vec3(0.,.59,0.),.19);
 float torso=ell(q-vec3(0.,.10,0.),vec3(.23,.30,.14));
 float arms=sm(ell(q-vec3(-.29,.09,0.),vec3(.11,.32,.11)),ell(q-vec3(.29,.09,0.),vec3(.11,.32,.11)),.04);
 float legs=sm(ell(q-vec3(-.13,-.46,0.),vec3(.12,.33,.13)),ell(q-vec3(.13,-.46,0.),vec3(.12,.33,.13)),.04);
 return sm(sm(sm(head,torso,.08),arms,.08),legs,.08);
}
float body(vec3 p){
 if(formBlend>=.9999)return shape(p,nextForm);
 if(formBlend<=.0001)return shape(p,form);
 return mix(shape(p,form),shape(p,nextForm),smoothstep(0.,1.,formBlend));
}
// When speaking, the entire volume is replaced by the two articulated liquid
// lips. No face, surrounding sheet, or stray droplets remain at full morph.
float fullMouth(vec3 p){
 float t=time*motion;
 float wide=clamp((mouth.x-.08)/.21,0.,1.);
 float w=mix(.55,.99,wide);
 float q=clamp(p.x/w,-1.,1.);
 float taper=sqrt(max(0.,1.-q*q));
 float opening=clamp((mouth.y-.007)/.118,0.,1.);
 float gap=mix(.004,.235,opening)*taper;
 float cupid=exp(-pow((abs(q)-.32)/.27,2.));
 float upperR=.105+.055*cupid+.035*(1.-wide);
 float lowerR=.14+.025*(1.-wide);
 // The lip corners taper and converge. The upper peaks form a Cupid's bow;
 // the lower lip is rounder, with a slight forward pout for O and U.
 float crease=.026*q*q-.022*(1.-cupid)*taper;
 float yUpper=crease+gap+upperR*taper*.91;
 float yLower=crease-gap-lowerR*taper*.91;
 float zCurve=.12*(1.-q*q)+.065*(1.-wide);
 vec3 u=p-vec3(0.,yUpper,zCurve);
 vec3 l=p-vec3(0.,yLower,zCurve+.025);
 float top=ell(u,vec3(w,upperR,.18+.045*(1.-wide)));
 float bottom=ell(l,vec3(w,lowerR,.20+.045*(1.-wide)));
 float lips=sm(top,bottom,.013);
 // Small moving ripples across the lips, preserving the actual open cavity.
 return lips+.0035*sin(p.x*27.+t*1.7)*sin(p.y*23.-t*1.3)*sin(p.z*19.+t*.9);
}
float scene(vec3 p){
 float morph=smoothstep(.015,.96,lip);
 if(morph>=.9999)return fullMouth(p);
 if(morph<=.0001)return body(p);
 // Interpolate whole surfaces, rather than stamping lips over a water blob.
 return mix(body(p),fullMouth(p),morph);
}
// Four-tap SDF normal. Entry/exit ray tracing uses an IOR of 1.333 for water.
vec3 norm(vec3 p){
 const float e=.0024;
 vec3 a=vec3(1.,-1.,-1.),b=vec3(-1.,-1.,1.),c=vec3(-1.,1.,-1.),d=vec3(1.,1.,1.);
 return normalize(a*scene(p+e*a)+b*scene(p+e*b)+c*scene(p+e*c)+d*scene(p+e*d));
}
float boxLight(vec3 r,vec3 axis,vec2 size){
 vec3 up=normalize(cross(axis,vec3(.02,0.,1.)));
 vec3 right=normalize(cross(up,axis));
 float z=max(.001,dot(r,axis));
 vec2 uv=abs(vec2(dot(r,right),dot(r,up))/z);
 return (1.-smoothstep(size.x*.78,size.x*1.15,uv.x))*(1.-smoothstep(size.y*.78,size.y*1.15,uv.y))*step(.2,z);
}
vec3 environment(vec3 r){
 // A procedural studio: broad white softboxes, a subtle cool fill and dark surroundings.
 vec3 grad=mix(vec3(.003,.009,.013),vec3(.13,.22,.28),smoothstep(-.8,.95,r.y));
 float key=boxLight(r,normalize(vec3(-.63,.55,.55)),vec2(.49,.82));
 float rim=boxLight(r,normalize(vec3(.74,.22,-.34)),vec2(.30,.84));
 float top=boxLight(r,normalize(vec3(.04,.93,-.12)),vec2(.64,.38));
 float thin=boxLight(r,normalize(vec3(-.19,-.37,-.89)),vec2(.12,.66));
 return grad+key*vec3(4.8,5.0,5.1)+rim*vec3(.85,1.4,1.62)+top*vec3(1.7,1.8,1.85)+thin*vec3(.34,.46,.55);
}
vec3 background(vec2 q){
 float pool=exp(-1.1*dot(q,q));
 float strip=exp(-pow((q.x+.55+.22*q.y)/.12,2.))*smoothstep(-1.6,-.6,q.y)*(1.-smoothstep(.5,1.8,q.y));
 float strip2=exp(-pow((q.x-.64-.16*q.y)/.095,2.))*exp(-.62*q.y*q.y);
 float softbox=exp(-pow((q.x-.62+.16*q.y)/.50,2.)-pow((q.y-.60)/1.25,2.));
 return vec3(.003,.007,.010)+pool*vec3(.018,.047,.067)+strip*vec3(.90,.95,1.)+strip2*vec3(.38,.63,.73)+softbox*vec3(.28,.39,.43);
}
vec3 tonemap(vec3 x){
 // Filmic exposure keeps small HDR glints bright without clipping the water body.
 x=max(x*1.38,vec3(0.));
 return pow(clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.),vec3(.78));
}
vec3 rotY(vec3 v,float a){float c=cos(a),s=sin(a);return vec3(c*v.x+s*v.z,v.y,-s*v.x+c*v.z);}
vec3 rotX(vec3 v,float a){float c=cos(a),s=sin(a);return vec3(v.x,c*v.y-s*v.z,s*v.y+c*v.z);}
vec3 orbit(vec3 v){return rotY(rotX(v,camera.y),camera.x);}
void main(){
 vec2 uv=(gl_FragCoord.xy-.5*res)/res.y;
 vec3 ro=orbit(vec3(0.,0.,3.25)),rd=orbit(normalize(vec3(uv*2.35,-2.5)));
 float rayProj=dot(ro,rd);
 float disc=rayProj*rayProj-dot(ro,ro)+1.36*1.36;
 if(disc<0.){gl_FragColor=vec4(0.);return;}
 float dst=max(0.,-rayProj-sqrt(disc)),hit=0.;vec3 p=ro;
 float rayEnd=-rayProj+sqrt(disc);
 for(int i=0;i<44;i++){p=ro+rd*dst;float d=scene(p);if(d<.0024){hit=1.;break;}dst+=max(d*.80,.0028);if(dst>rayEnd)break;}
 if(hit<.5){gl_FragColor=vec4(0.);return;}
 vec3 n=norm(p);
 float cosine=clamp(dot(-rd,n),0.,1.);
 // Schlick Fresnel: water reflects little head-on and strongly at grazing angles.
 float fresnel=.0204+.9796*pow(1.-cosine,5.);
 vec3 reflected=environment(reflect(rd,n));
 vec3 inside=refract(rd,n,1./1.333);
 vec3 thru=rotX(rotY(inside,-camera.x),-camera.y);
 vec3 camP=rotX(rotY(p,-camera.x),-camera.y);
 vec2 refXY=camP.xy+thru.xy*.95;
 vec3 transmission=background(refXY)*vec3(.86,.95,.99);
 transmission+=environment(inside)*.13;
 transmission+=vec3(.012,.045,.056)*(1.-cosine);
 vec3 col=mix(transmission,reflected,fresnel);
 // The light path at shallow angles includes a soft internal reflection from the back surface.
 col+=reflected*.028;
 // Crisp microfacet glints along curved water surfaces.
 float spec=pow(max(0.,dot(n,normalize(vec3(-.6,.64,.48)))),94.);
 col+=spec*vec3(2.5,2.55,2.60);
 float edge=pow(1.-cosine,6.);
 col+=edge*vec3(.13,.23,.28);

 col+=voice*.025*vec3(.12,.43,.55);
 // Slightly translucent against the UI; the ray-traced background is the main transmission.
 gl_FragColor=vec4(tonemap(col),.93+.07*fresnel);
}

`;

// A separate, cheap high-resolution presentation pass smooths low-resolution
// raymarch edges without quadrupling the water-shader work on Intel Macs.
const screenFrag=`precision mediump float;
uniform sampler2D surface;uniform vec2 outputSize,inputSize;
float edgeMetric(vec4 c){return dot(c.rgb*c.a,vec3(.299,.587,.114))+.23*c.a;}
void main(){
 vec2 uv=gl_FragCoord.xy/outputSize, texel=1./inputSize;
 vec4 c=texture2D(surface,uv);
 vec4 n=texture2D(surface,uv+vec2(0.,texel.y)),s=texture2D(surface,uv-vec2(0.,texel.y));
 vec4 e=texture2D(surface,uv+vec2(texel.x,0.)),w=texture2D(surface,uv-vec2(texel.x,0.));
 float m=edgeMetric(c),lo=min(m,min(min(edgeMetric(n),edgeMetric(s)),min(edgeMetric(e),edgeMetric(w))));
 float hi=max(m,max(max(edgeMetric(n),edgeMetric(s)),max(edgeMetric(e),edgeMetric(w))));
 float delta=hi-lo;
 if(delta<.055){gl_FragColor=c;return;}
 vec2 dir=vec2(edgeMetric(w)-edgeMetric(e),edgeMetric(s)-edgeMetric(n));
 // Blend across the estimated edge normal. The source texture uses
 // bilinear sampling; keep enough of the center to retain fine droplets.
 vec2 normal=normalize(dir+vec2(.00001));
 vec4 a=texture2D(surface,uv+normal*texel*.36);
 vec4 b=texture2D(surface,uv-normal*texel*.36);
 vec4 filtered=c*.64+(a+b)*.18;
 gl_FragColor=filtered;
}
`;
export function createRenderer(canvas){
 const gl=canvas.getContext('webgl',{alpha:true,antialias:false,premultipliedAlpha:false,preserveDrawingBuffer:false});if(!gl)throw Error('WebGL unavailable');
 function compile(type,src){const shader=gl.createShader(type);gl.shaderSource(shader,src);gl.compileShader(shader);if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));return shader;}
 function link(fragment){const p=gl.createProgram();const vs=compile(gl.VERTEX_SHADER,vert),fs=compile(gl.FRAGMENT_SHADER,fragment);gl.attachShader(p,vs);gl.attachShader(p,fs);gl.linkProgram(p);gl.deleteShader(vs);gl.deleteShader(fs);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));return p;}
 const waterProgram=link(frag),screen=link(screenFrag);
 let shapeProgram=null;
 const buf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,-1,1,1,-1,1,1]),gl.STATIC_DRAW);
 const sPos=gl.getAttribLocation(screen,'p');
 const binding=program=>({program,pos:gl.getAttribLocation(program,'p'),u:Object.fromEntries(['res','time','form','nextForm','formBlend','voice','motion','lip','mouth','camera'].map(x=>[x,gl.getUniformLocation(program,x)]))});
 const cinematic=binding(waterProgram);
 const su=Object.fromEntries(['surface','outputSize','inputSize'].map(x=>[x,gl.getUniformLocation(screen,x)]));
 const texture=gl.createTexture(),framebuffer=gl.createFramebuffer();
 gl.bindTexture(gl.TEXTURE_2D,texture);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
 let sourceSize=0;
 function use(program,position){gl.useProgram(program);gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.enableVertexAttribArray(position);gl.vertexAttribPointer(position,2,gl.FLOAT,false,0,0);}
 return (time,form,voice,motion,lip,mouth,view={yaw:0,pitch:0,scale:.85})=>{
  const css=Math.max(1,canvas.clientWidth);
  const cap=css>520?544:416,scale=Math.max(.35,Math.min(1,view.scale??.62));
  const wanted=Math.min(cap,Math.max(192,Math.round(css*scale)));
  const size=Math.max(192,Math.round(wanted/16)*16);
  const display=Math.max(size,Math.min(1152,Math.round(css*Math.min(devicePixelRatio||1,1.5))));
  if(canvas.width!==display||canvas.height!==display)canvas.width=canvas.height=display;
  if(sourceSize!==size){
   sourceSize=size;gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,texture);
   gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,size,size,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
   gl.bindFramebuffer(gl.FRAMEBUFFER,framebuffer);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,texture,0);
   if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Water render target unavailable');
  }
  const isWater=form.to===2&&(form.from===2||form.blend>=.9999);
  const active=isWater?cinematic:(shapeProgram??=binding(link(shapeFrag)));
  const u=active.u;
  gl.bindFramebuffer(gl.FRAMEBUFFER,framebuffer);gl.viewport(0,0,size,size);use(active.program,active.pos);
  gl.uniform2f(u.res,size,size);gl.uniform1f(u.time,time);gl.uniform1f(u.form,form.from);gl.uniform1f(u.nextForm,form.to);gl.uniform1f(u.formBlend,form.blend);gl.uniform1f(u.voice,voice);gl.uniform1f(u.motion,motion?1:0);gl.uniform1f(u.lip,lip);gl.uniform2f(u.mouth,mouth[0],mouth[1]);gl.uniform2f(u.camera,view.yaw??0,view.pitch??0);gl.drawArrays(gl.TRIANGLES,0,6);
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,display,display);use(screen,sPos);
  gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,texture);gl.uniform1i(su.surface,0);gl.uniform2f(su.outputSize,display,display);gl.uniform2f(su.inputSize,size,size);gl.drawArrays(gl.TRIANGLES,0,6);
 };
}
