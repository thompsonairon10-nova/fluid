// Pure data -> fixed-size oriented point clouds. No evaluator or remote resources.
const inks={rain:null,ink:[.055,.045,.16],ice:[.8,.97,1],blush:[1,.29,.54],gold:[1,.68,.15],aqua:[.12,.87,1],lilac:[.54,.31,1],indigo:[.17,.15,.52],mint:[.19,1,.66],orange:[1,.39,.1],red:[1,.17,.26],blue:[.12,.34,1]};
const tau2=Math.PI*2;
function exactKeys(o,keys){return o&&Object.getPrototypeOf(o)===Object.prototype&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k))}
function triple(a,min,max){return Array.isArray(a)&&a.length===3&&[0,1,2].every(i=>Number.isFinite(a[i])&&a[i]>=min&&a[i]<=max)}
export function validateForm(data){
 if(typeof data==='string'){if(data.length>24000)throw Error('Shape data limit');data=JSON.parse(data)}
 if(!exactKeys(data,['version','parts'])||data.version!==2||!Array.isArray(data.parts)||!data.parts.length||data.parts.length>96)throw Error('Expected 1 to 96 parts');
 for(const p of data.parts){
  if(!exactKeys(p,['kind','at','size','rot','ink'])||!['orb','block','cone','ring','rod'].includes(p.kind)||!triple(p.at,-6,6)||!triple(p.size,.006,4)||!triple(p.rot,-6.29,6.29)||typeof p.ink!=='string'||!Object.hasOwn(inks,p.ink))throw Error('Invalid 3D part')
 }
 return data.parts;
}
function finishForm(points,rgb){
 let lo=[Infinity,Infinity,Infinity],hi=lo.map(()=>-Infinity);
 for(let i=0;i<points.length;i++){const k=i%3;lo[k]=Math.min(lo[k],points[i]);hi[k]=Math.max(hi[k],points[i])}
 const scale=Math.min(3.85/(hi[0]-lo[0]),2.73/(hi[1]-lo[1]),2.23/(hi[2]-lo[2]));
 if(!Number.isFinite(scale)||scale>1000)throw Error('Empty geometry');
 for(let i=0;i<points.length;i++){const k=i%3;points[i]=(points[i]-(lo[k]+hi[k])/2)*scale}
 return {points,rgb};
}
export function sampleForm(data,n){
 const parts=validateForm(data);
 if(!Number.isInteger(n)||n<1024||n>12000)throw Error('Particle limit');
 const points=new Float32Array(n*3),rgb=new Float32Array(n*3);
 const weights=parts.map(({size:[a,b,c],kind,ink})=>(a*b+b*c+a*c)**.83*(kind==='ring'?.46:1)*(ink==='ink'||ink==='ice'?1.45:1)+.003);
 const total=weights.reduce((a,b)=>a+b);let end=0,w=0;
 for(const [j,{kind,at,size:[a,b,c],rot:[rx,ry,rz],ink}] of parts.entries()){
  const start=end;w+=weights[j];end=j===parts.length-1?n:Math.round((n-8*parts.length)*w/total)+8*(j+1);
  const sx=Math.sin(rx),cx=Math.cos(rx),sy=Math.sin(ry),cy=Math.cos(ry),sz=Math.sin(rz),cz=Math.cos(rz);
  for(let i=start;i<end;i++){
   const t=(i-start+.5)/(end-start),angle=i*2.39996323,co=Math.cos(angle),si=Math.sin(angle),r=Math.sqrt(4*t*(1-t));
   let x=r*co,y=1-2*t,z=r*si;
   if(kind==='block'){const d=Math.max(Math.abs(x),Math.abs(y),Math.abs(z));x/=d;y/=d;z/=d}
   if(kind==='rod'){x=co;z=si}
   if(kind==='cone'){x=co*Math.sqrt(t);z=si*Math.sqrt(t);y=1-2*Math.sqrt(t)}
   if(kind==='ring'){x=(1+c/a*Math.cos(tau2*t))*co;y=(1+c/b*Math.cos(tau2*t))*si;z=Math.sin(tau2*t)}
   x*=a;y*=b;z*=c;
   const Y=y*cx-z*sx,Z=z*cx+y*sx,X=x*cy+Z*sy;
   const k=3*i,px=at[0]+X*cz-Y*sz,py=at[1]+X*sz+Y*cz,pz=at[2]+Z*cy-x*sy;
   points[k]=px;points[k+1]=py;points[k+2]=pz;
   const g=Math.min(1,Math.max(0,.5+.34*px+.13*py+.06*si)),h=Math.sin(Math.PI*g);
   const color=inks[ink]??[.1+.9*g,.2+.55*(1-h)+.16*g,1-.85*g+.26*h];
   const light=ink==='ice'?1.15:Math.max(.44,.9+.18*z/c+.17*y/b-.09*x/a);
   for(let u=0;u<3;u++)rgb[k+u]=color[u]*light
  }
 }
 return finishForm(points,rgb)
}
// Bounded OBJ vertices only. No texture, material or path resolution.
export function pointCloud(text,n){
 if(typeof text!=='string'||text.length>1500000||!Number.isInteger(n)||n<1024||n>12000)throw Error('Mesh limit');
 const vertices=[];let count=0;
 for(const line of text.split('\n',50001)){
  if(++count>50000||line.length>1024)throw Error('Line limit');
  if(!/^v\s/.test(line))continue;
  const a=line.trim().split(/\s+/).slice(1).map(Number);
  if(!triple(a,-1e5,1e5)||vertices.length>=40000)throw Error('Vertex limit');
  vertices.push(a)
 }
 if(vertices.length<80)throw Error('Use a dense OBJ with at least 80 vertices');
 const points=new Float32Array(n*3);for(let i=0;i<n;i++)points.set(vertices[vertices.length<n?i%vertices.length:Math.floor(i*vertices.length/n)],3*i);
 return finishForm(points,null)
}
export function composeForm(text){
 if(typeof text!=='string'||text.length>120||!text.trim()||/[<>{};\x00-\x1f]/.test(text))return null;
 const s=text.toLowerCase().replace(/\b(?:babys|babies|infants?|newborns?)\b/g,'baby').replace(/-/g,' ');
 const has=pattern=>new RegExp('\\b(?:'+pattern+')\\b').test(s);
 const parts=[],pair=f=>{f(-1);f(1)};
 const pick=['blue','mint','red','gold','orange','aqua','lilac'].find(k=>has(k))??(has('pink')?'blush':has('green')?'mint':has('purple')?'lilac':'rain');
 const put=(kind,x,y,z,a,b,c,ink=pick,angle=0,pitch=0,yaw=0)=>{if(parts.length===96)throw Error('Too many features');parts.push({kind,at:[x,y,z],size:[a,b,c],rot:[pitch,yaw,angle],ink})};
 const orb=(...args)=>put('orb',...args),box=(...args)=>put('block',...args),cone=(...args)=>put('cone',...args),ring=(...args)=>put('ring',...args);
 const limb=(x,y,X,Y,z,r,color=pick)=>orb((x+X)/2,(y+Y)/2,z,r,Math.hypot(X-x,Y-y)/2+.55*r,r,color,-Math.atan2(X-x,Y-y));
 let head=null,body=[0,0,.8],kind='';
 const animal=has('cat|kitten|kitty|dog|puppy|bunny|rabbit|bears?|panda|tiger|lion|fox|animals?|monkey|pig|mouse|koala|wolf|elephant|hamster|frog|cow|horses?|pony|unicorn');
 function face(x,y,r,baby=false,pet=false){
  head=[x,y,r];const e=(a,b,c,u,v,w,ink,angle=0)=>orb(x+a*r,y+b*r,c*r,u*r,v*r,w*r,ink,angle);
  e(0,0,0,1,baby?.93:pet?.88:1.12,.78,pick);
  pair(d=>{
   if(!pet||has('monkey|ears|mouse|bear|panda|koala|elephant')){
    const q=pet?.4:.21,ey=pet?.68:-.03;
    e(d*.98,ey,0,q,q*1.18,.15,pick);e(d*.99,ey,.12,q*.62,q*.73,.06,'blush')
   }else if(has('dog|puppy|bunny|rabbit|horse|pony|unicorn')){
    const dog=has('dog|puppy');e(d*(dog?.9:.46),dog?.1:1.14,.02,.245,.63,.22, dog?'indigo':pick,-d*.22);
    if(!dog)e(d*.46,1.14,.21,.11,.46,.07,'blush',-d*.22)
   }else {cone(x+d*.65*r,y+.83*r,0,.34*r,.42*r,.21*r,pick,-d*.29);cone(x+d*.65*r,y+.83*r,.135*r,.195*r,.25*r,.09*r,'blush',-d*.29)}
   const ex=d*.38,ey=baby?-.015:.12,eye=has('big eyes|large eyes')?1.3:1;
   if(has('panda'))e(ex,ey,.69,.26,.29,.085,'indigo',-d*.28);
   if(has('sleepy|sleeping|closed eyes'))e(ex,ey,.78,.16,.032,.035,'ink');
   else{
    e(ex,ey,.712,.181*eye,.207*eye,.089,'ice');
    e(ex,ey,.792,.138*eye,.172*eye,.056,'ink');
    e(ex-.04,ey+.061,.85,.047,.051,.022,'ice')
   }
   e(d*.575,-.226,.65,.158,.083,.058,'blush');
   if(!pet&&!baby)e(ex,.414,.666,.206,.042,.05,'indigo',d*(has('angry')?.38:-.1));
   if(has('glasses|spectacles|sunglasses'))ring(x+ex*r,y+ey*r,.89*r,.287*r,.25*r,.035*r,'gold');
   if(has('cat|kitten|tiger|fox'))for(let j=-1;j<=1;j++)e(.8*d,-.23+j*.09,.715,.375,.016,.021,'ice',d*j*.12);
  });
  if(has('glasses|spectacles|sunglasses'))e(0,.1,.9,.13,.025,.025,'gold');
  e(0,-.155,.795,pet?.14:.094,.088,.093,pet?'ink':'orange');
  if(has('elephant'))e(0,-.58,.805,.13,.54,.12,'aqua',.24);
  else if(has('pacifier')){e(0,-.41,.758,.26,.16,.08,'mint');ring(x,y-.49*r,.885*r,.126*r,.126*r,.03*r,'gold')}
  else if(has('surprised|shocked'))e(0,-.42,.78,.11,.145,.05,'ink');
  else for(let j=-4;j<=4;j++){const t=j/4;e(t*.245,-.445+(has('sad|angry')?-1:1)*.114*t*t,.745,.055,.041,.047,'ink',t*.5)}
  if(baby)for(let j=0;j<8;j++){const a=j*.57;e(-.15+.18*Math.sin(a),.95-.16*Math.cos(a),.24,.06,.058,.066,'gold')}
  else if(!pet&&!has('bald'))for(let i=-4;i<=4;i++)e(.195*i,.95-.02*i*i,.29,.23,.21,.20,'indigo',i*.13)
 }
 function wings(x,y,r){
  pair(d=>{for(let i=0;i<4;i++)orb(x+d*(1.13+.085*i)*r,y+(.64-.305*i)*r,-.28,.25*r,(.89-.09*i)*r,.1*r,i%2?'lilac':'aqua',-d*(.67+.22*i))})
 }
 if(has('baby|toddler|child|kid|person|human|man|woman|girl|boy|astronaut|princess|angel|fairy|people|dancer')||animal||has('faces?|portrait|emoji|smiley|head')){
  const baby=has('baby|toddler'),bust=has('faces?|portrait|emoji|smiley|head')&&!baby;
  kind=baby?'baby':animal?'animal':bust?'face':'person';
  if(bust)face(0,0,1,false,animal);
  else{
   const small=baby||animal,r=small?.61:.39,y=small?.54:.89;
   body=[0,-.36,.59];face(0,y,r,baby,animal);
   orb(0,-.39,-.025,small?.54:.405,.59,.385,has('dress')?'blush':animal?pick:'aqua');
   if(has('dress|princess|fairy'))cone(0,-.495,0,.66,.52,.42,'blush');
   pair(d=>{
    const up=has('waving|arms up|dancing')&&d===1;
    limb(d*.33,-.105,d*.755,up?.53:-.53,.025,small?.147:.108,animal?pick:'lilac');
    orb(d*.76,up?.55:-.55,.08,.15,.147,.15,'gold');
    const fx=small?.39:.205,fy=small?-.92:-1.29;
    limb(d*.22,-.65,d*fx,fy,.1,small?.207:.14,'indigo');
    orb(d*fx,fy,.25,small?.247:.19,small?.257:.126,.222,pick);
    if(small)orb(d*fx,fy,.46,.128,.147,.075,'blush');
   });
   if(baby){orb(0,-.196,.344,.263,.23,.075,'ice');orb(0,-.196,.416,.115,.113,.051,'blush')}
   else if(animal){orb(0,-.42,.338,.301,.359,.095,'ice');orb(.665,-.576,-.14,.148,.526,.14,pick,-.71)}
   else for(let j=0;j<3;j++)orb(0,.003-j*.211,.374,.052,.052,.042,'gold');
  }
 }
 else if(has('dinosaur|dino|dragon|t rex|stegosaurus|brontosaurus|sauropod|lizard|turtle')){
  kind='reptile';body=[0,-.16,.88];
  orb(-.1,-.21,0,.97,.51,.43,pick);orb(-.09,-.323,.235,.766,.317,.225,'mint');
  cone(-1.21,-.08,0,.29,.71,.262,pick,1.18);
  for(let j=0;j<6;j++)cone(-1.19+j*.276,.22-.065*(j-3)**2,0,.158,.235,.1,'gold',.33-j*.104);
  limb(.531,-.23,.896,.757,0,.217);
  orb(1.029,.774,0,.435,.34,.376,pick);orb(1.315,.66,.118,.342,.19,.22,'mint');
  orb(1.086,.843,.353,.109,.137,.051,'ice');orb(1.109,.843,.403,.071,.094,.03,'ink');
  orb(1.504,.718,.307,.041,.041,.034,'ink');orb(1.344,.571,.338,.177,.024,.033,'ink',.06);
  for(const d of [-1,1])for(const t of [-1,1]){const x=d*.52+t*.12;limb(x,-.46,x-.07,-.978,t*.18,.137,t>0?pick:'indigo');orb(x,-.985,t*.18,.21,.106,.149,'aqua')}
  head=[1.035,.765,.36];
 }
 else if(has('airplane|plane|aircraft|jet|rocket|spaceship|spacecraft|helicopter')){
  kind='aircraft';const rocket=has('rocket|spaceship|spacecraft');
  orb(0,0,0,.31,1.36,.295,pick);cone(0,1.122,0,.241,.476,.231,'blush');
  pair(d=>{orb(d*.797,-.152,-.038,.276,1.054,.119,'aqua',d*1.117);orb(d*.419,-1.049,0,.135,.512,.101,'lilac',d*1.18);if(!rocket)orb(d*.776,-.002,.12,.144,.387,.128,'gold')});
  if(rocket)cone(0,-1.479,0,.225,.465,.195,'orange',Math.PI);
  orb(0,.667,.259,.181,.218,.07,'indigo');
  for(let j=0;j<4;j++)orb(0,.261-j*.24,.296,.064,.07,.038,'ice');
 }
 else if(has('flower|rose|daisy|sunflower|tulip|plant|tree|cactus|palm|mushroom')){
  kind='plant';limb(0,-1.25,0,.39,0,.062,'mint');pair(d=>orb(d*.284,-.68+.2*d,0,.165,.48,.071,'mint',-d*.876));
  const count=has('sunflower')?14:has('rose')?10:7;
  if(has('tree|palm'))for(let j=0;j<3;j++)cone(0,.796-j*.384,0,.53+.166*j,.576,.477,'mint');
  else if(has('mushroom')){orb(0,.467,0,.895,.565,.687,'blush');for(let j=-2;j<=2;j++)orb(j*.301,.64-j*j*.082,.653-j*j*.042,.098,.087,.085,'ice')}
  else {for(let j=0;j<count;j++){const a=tau2*j/count;orb(.515*Math.sin(a),.388+.515*Math.cos(a),0,.212,.433,.102,pick,-a)}orb(0,.388,.173,.392,.392,.22,'gold')}
 }
 else if(has('house|home|cottage|castle|tower|skyscraper|building|barn|church')){
  kind='architecture';box(0,-.257,0,1,.793,.57,pick);box(0,-.59,.591,.229,.461,.06,'indigo');orb(.109,-.619,.664,.04,.044,.039,'gold');
  pair(d=>{box(d*.609,-.116,.61,.207,.243,.058,'ice');box(d*.61,-.116,.684,.022,.253,.027,'blue');box(d*.61,-.116,.684,.225,.026,.027,'blue');
   if(has('castle|tower|church')){box(d*.942,.054,0,.257,1.122,.493,'aqua');cone(d*.942,1.38,0,.393,.45,.408,'blush')}});
  if(!has('building|skyscraper')){for(let j=0;j<9;j++)box(0,.468+j*.101,0,1.2-j*.127,.064,.686,'blush');box(.622,.991,-.137,.149,.342,.127,'lilac')}
 }
 else if(has('robot|alien|monster|creature|snowman|ghost|penguin|owl|bird|duck|chicken')){
  kind='creature';head=[0,.571,.648];body=[0,-.42,.64];const robot=has('robot');
  const cell=robot?box:orb;cell(0,.571,0,.694,.538,.388,pick);cell(0,-.427,0,.536,.518,.362,'lilac');
  const eyes=has('three eyes|three eyed|3 eyes')?3:has('cyclops|one eye')?1:2;
  for(let j=0;j<eyes;j++){const x=(j-(eyes-1)/2)*.403;orb(x,.632,.381,.157,.197,.06,'ice');orb(x,.621,.44,.09,.119,.036,'ink')}
  if(has('penguin|owl|bird|duck|chicken'))cone(0,.359,.477,.136,.129,.111,'gold',Math.PI);
  else box(0,.307,.411,.251,.039,.054,'gold');
  pair(d=>{limb(.507*d,-.2,.87*d,-.68,0,.122,'aqua');orb(.302*d,-1.017,.09,.232,.136,.238,'gold')});
  if(robot||has('alien')){limb(0,1,0,1.363,0,.039,'aqua');orb(0,1.381,0,.119,.117,.117,'blush')}
 }
 else if(has('fish|shark|whale|dolphin|submarine|octopus|jellyfish|butterfly|bee|insect|spider')){
  kind='creature';const oct=has('octopus|jellyfish|spider'),bug=has('butterfly|bee|insect');
  if(oct||bug){orb(0,.38,0,bug?.246:.74,.682,.48,pick);pair(d=>{orb(d*(bug?.11:.24),.464,.46,.095,.126,.061,'ink');
  for(let j=0;j<4;j++)limb(d*(.102+j*.13),-.036,d*(.17+j*.321),-.98+.086*j,0,.095,j%2?'blush':'aqua')})}
  else {orb(0,0,0,1.24,.552,.47,pick);pair(d=>orb(-1.24,d*.233,0,.174,.521,.106,'aqua',d*.77));cone(-.209,.567,0,.312,.344,.135,'lilac',.55);orb(.75,.096,.391,.129,.122,.051,'ice');orb(.771,.101,.439,.072,.078,.048,'ink')}
 }
 else if(has('cup|coffee|mug|teapot|bottle|vase|hat|cake|hamburger|pizza|apple|pear|orange|pumpkin|cherry|balloon|planet|saturn|sun|moon|ball|globe|snowball')){
  kind='round';const cup=has('cup|mug|coffee|bottle|vase|teapot');
  if(cup){put('rod',0,0,0,.69,.766,.69,pick);ring(0,.77,0,.69,.69,.052,'ice',0,Math.PI/2);ring(.775,0,0,.37,.451,.093,pick)}
  else {orb(0,0,0,1,1,.96,pick);if(has('planet|saturn|globe'))ring(0,0,0,1.732,1.732,.081,'gold',-.28,1.244);
  if(has('apple|pear|pumpkin|cherry')){limb(0,.874,.13,1.392,0,.055,'gold');orb(.312,1.215,0,.137,.34,.094,'mint',-.94)}
  if(has('sun'))for(let j=0;j<12;j++){const a=j*Math.PI/6;cone(Math.sin(a)*1.22,Math.cos(a)*1.22,0,.167,.253,.115,'gold',-a)}}
 }
 else if(has('train|bus|truck|car|van|taxi|tractor|bicycle|bike|motorcycle|skateboard|boat|ship|sailboat')){
  kind='vehicle';box(0,-.16,0,1.32,.284,.393,pick);
  if(has('boat|ship|sailboat')){limb(0,0,0,1.388,0,.044,'gold');cone(.448,.691,0,.521,.603,.1,'ice',.42)}
  else{box(.08,.366,0,.76,.311,.371,pick);pair(d=>{box(.37*d,.378,.384,.285,.19,.048,'ice');ring(.868*d,-.504,.412,.293,.293,.099,'indigo');orb(.868*d,-.504,.441,.131,.131,.064,'gold')})}
 }
 else if(has('sword|wand|guitar|violin|hammer|key|pencil|pen|lollipop|torch|flag')){
  kind='long';limb(0,-1.29,0,.96,0,.096,'gold');
  if(has('guitar|violin')){orb(0,-.763,0,.647,.552,.194,pick);orb(0,-.223,0,.459,.438,.196,pick);orb(0,-.374,.2,.184,.184,.042,'ink');box(0,1.142,0,.166,.267,.071,'aqua')}
  else if(has('hammer|flag'))box(has('flag')?.635:0,.88,0,.721,.322,.134,pick);
  else if(has('key')){ring(0,.869,0,.449,.449,.107,pick);box(.164,-1.09,0,.26,.103,.12,pick)}
  else {cone(0,.35,0,.195,1,.165,pick);box(0,-.682,0,.519,.075,.093,'lilac')}
 }
 else if(has('cube|sphere|box|pyramid|diamond|ring|orb|cylinder|cone|disc|ball|torus|heart|star|wings|horns|ears|legs|eyes')){
  kind='compound';const fn=has('cube|box|diamond')?box:has('pyramid|cone')?cone:has('ring|torus')?ring:orb;
  fn(0,0,0,.82,.82,fn===ring?.151:.76,pick,has('diamond')?.785:0);
  if(has('eyes'))pair(d=>{orb(d*.289,.14,.715,.149,.171,.071,'ice');orb(d*.289,.12,.786,.088,.104,.038,'ink')});
  if(has('legs'))pair(d=>limb(d*.34,-.455,d*.48,-1.145,0,.13));
 }
 else return null;
 const [x,y,r]=head??body;
 if(has('wing|wings|winged|flying|fairy|angel|butterfly|dragon|bee'))wings(...body);
 if(has('crown|crowned|princess|king|queen|royal')){box(x,y+r*1.034,.228,r*.65,r*.127,r*.146,'gold');for(let i=-2;i<=2;i++)cone(x+.257*r*i,y+1.31*r,.232,.155*r,(i%2?.17:.291)*r,.134*r,'gold')}
 if(has('hat|cap|top hat')&&head){box(x,y+.917*r,.115,.924*r,.078*r,.47*r,'indigo');box(x,y+1.241*r,0,.61*r,.313*r,.47*r,pick)}
 if(has('horn|unicorn'))cone(x,y+1.2*r,.22,.135*r,.52*r,.152*r,'gold');
 if(has('horns|horned|dragon'))pair(d=>cone(x+d*.579*r,y+1.1*r,.055,.173*r,.411*r,.177*r,'gold',-d*.33));
 if(has('ears|bunny ears')&&!animal)pair(d=>orb(x+.56*d*r,y+1.248*r,0,.191*r,.541*r,.124*r,'blush',-d*.311));
 if(has('antenna|antennae'))pair(d=>{limb(x+.26*d*r,y+.76*r,x+.62*d*r,y+1.34*r,0,.04);orb(x+.62*d*r,y+1.34*r,0,.109,.109,.109,'gold')});
 if(has('tail')&&!animal)limb(-.39,-.336,-1.256,.234,-.166,.128);
 if(has('bow tie|bowtie'))pair(d=>orb(x+.147*r*d,y-.948*r,.52*r,.179*r,.111*r,.078*r,'blush',d*.32));
 if(has('wheels|wheeled')&&kind!=='vehicle')pair(d=>ring(d*.568,-1.02,.07,.284,.284,.103,'aqua'));
 const spec={version:2,parts};validateForm(spec);return spec
}
