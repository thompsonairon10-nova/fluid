// Local visual commands. Only explicit transformation language is intercepted;
// ordinary messages continue to the user's existing Powers runtime.
export const SHAPES=Object.freeze({
 sphere:1,water:2,chart:3,heart:4,star:5,cube:6,diamond:7,ring:8,
 infinity:9,pyramid:10,droplet:11,flower:12,crescent:13,house:14,
 tree:15,car:16,person:17,mouth:18,chrome:19,browser:20,folder:21,calculator:22,document:23,terminal:24,app:25,mail:26,music:27,camera:28,calendar:29,settings:32
});
const aliases=Object.freeze({liquid:'water',fluid:'water',wave:'water',orb:'sphere',globe:'sphere',planet:'sphere',ball:'sphere',box:'cube',donut:'ring',torus:'ring',drop:'droplet',moon:'crescent',home:'house',human:'person',lips:'mouth',gear:'settings',preferences:'settings',reset:'water',normal:'water'});
export function shapeCommand(text){
 const clean=String(text??'').trim().toLowerCase().replace(/[.!?]+$/,'');
 if(clean==='reset shape'||clean==='back to water')return {name:'water',id:2};
 const m=clean.match(/^(?:please\s+)?(?:transform\s+(?:yourself\s+)?into|turn\s+(?:yourself\s+)?into|change\s+(?:yourself\s+)?into|become|morph\s+into|shape\s*:?)\s+(?:(?:a|an|the)\s+)?(.+)$/);
 if(!m)return null;
 const name=m[1].trim(), canonical=Object.prototype.hasOwnProperty.call(aliases,name)?aliases[name]:name;
 if(Object.prototype.hasOwnProperty.call(SHAPES,canonical))return {name:canonical,id:SHAPES[canonical]};
 return {unsupported:name};
}
// Return the dominant endpoint when interrupting a morph. It prevents unrelated
// intermediate presets while continuously blending consecutive chosen surfaces.
export function retargetShape(transition,target){
 if(target===transition.to)return transition;
 return {from:transition.blend<.5?transition.from:transition.to,to:target,blend:0};
}

// Keep visual requests local. A normal chat endpoint can run tools, so do not use it to obtain geometry.
export function commandRoute(input){
 const s=String(input??'').trim().toLowerCase().replace(/[’]/g,"'").replace(/[.!?]+$/,'').trim().replace(/\s+/g,' ').replace(/^(?:(?:hey )?(?:nova|powers)[, ]+|please[, ]+|(?:can|could|would) you )+/,'').replace(/(?:,? please)$/,'');
 if(/^(?:don't|do not|never|stop|not|no|can't|avoid) (?:please )?(?:open|launch|build|make|form|turn|become)\b/.test(s))return 'hold';
 if(/^make (?:sure|sense|it clear|me (?:laugh|smile)|a note (?:of|that)|up (?:a|an))\b/.test(s))return 'chat';
 if(/^(?:make|form|turn (?:yourself )?into|transform (?:yourself )?into|change (?:yourself )?into|become|morph into|shape\b)/.test(s)&&/^(?:make|form|turn|transform|change|become|morph|shape)\b/.test(s)){
 const name=s.replace(/^(?:make|form|turn (?:yourself )?into|transform (?:yourself )?into|change (?:yourself )?into|become|morph into|shape\s*:?)\s*/,'').replace(/^(?:me |yourself (?:into )?)?/,'').replace(/^(?:a|an|the) /,'');
 if(!name||name.length>60||!/^[\p{L}\p{N}][\p{L}\p{N} '-]*$/u.test(name)||/\b(?:and|or|then|instead|not|don't|open|build|run|launch|delete|execute)\b/.test(name)||/^(?:it|one|that|something|a|an|the|this|me)$/.test(name))return 'hold';
 const shape=shapeCommand('become '+name);
 return shape?{shape}:'hold';
 }
 if(/^(?:open|launch|build)(?: up)?(?: (?:a|an|the|it|that|something|this))?$/.test(s))return 'hold';
 if(/^(?:open|launch|build)\b/.test(s)&&/\b(?:or|then|and) (?:make|open|launch|build|form|turn into)\b/.test(s))return 'hold';
 if(/^build\s+/.test(s))return 'build';
 return 'chat';
}
