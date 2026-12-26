/** Visual mouth poses. Silent preview uses spelling heuristics; audio mode estimates
 * mouth shapes from the spectrum unless a real, externally supplied cue track exists. */
export const POSES=Object.freeze({
 rest:[.18,.012], MBP:[.21,.007], FV:[.22,.025], TH:[.18,.046], AI:[.24,.125], E:[.29,.064], O:[.105,.12], U:[.08,.065], SZ:[.24,.038], L:[.20,.085]
});
export function spellingCues(word){
 const s=String(word).toLowerCase().replace(/[^a-z]/g,'');if(!s)return ['rest'];
 const parts=s.match(/oo|ou|ow|ee|ea|ai|ay|th|sh|ch|ph|[a-z]/g)??[];
 return parts.map(p=>/^[mbp]$/.test(p)?'MBP':/^(f|v|ph)$/.test(p)?'FV':p==='th'?'TH':/^(a|ai|ay|i|y)$/.test(p)?'AI':/^(e|ee|ea)$/.test(p)?'E':/^(o|ow|ou)$/.test(p)?'O':/^(u|oo|w)$/.test(p)?'U':/^(s|z|sh|ch|j|x)$/.test(p)?'SZ':'L');
}
export function poseForText(text,progress){
 const tokens=String(text??'').match(/\S+/g)??[];if(!tokens.length)return {word:'',pose:'rest',form:2};
 const p=Math.max(0,Math.min(.999999,progress)), scaled=p*tokens.length,word=tokens[Math.floor(scaled)];
 const cues=spellingCues(word),index=Math.min(cues.length-1,Math.floor((scaled%1)*cues.length));
 return {word,pose:cues[index],form:conceptForm(text)};
}
export function conceptForm(text){
 const s=String(text).toLowerCase();
 if(/\b(water|wave|flow|ocean|fluid|liquid|river|rain)\b/.test(s))return 2;
 if(/\b(data|chart|graph|numbers|statistics|growth|report|market)\b/.test(s))return 3;
 if(/\b(planet|world|orb|globe|sphere|space|earth|sun)\b/.test(s))return 1;
 return 2;
}
export function acousticPose(level,spectrum,sampleRate){
 if(level<.045||!spectrum.length)return 'rest';let low=0,mid=0,high=0;
 for(let i=1;i<spectrum.length;i++){const hz=i*sampleRate/(2*spectrum.length),v=spectrum[i];if(hz<650)low+=v;else if(hz<2200)mid+=v;else if(hz<5500)high+=v;}
 if(high>mid*1.35&&high>low*1.7)return 'SZ';
 if(low>mid*.92)return level>.24?'O':'U';
 return level>.32?'AI':'E';
}
export function parseCueTrack(raw){
 if(!Array.isArray(raw)||!raw.length||raw.length>5000)throw Error('Expected 1–5000 timestamped cues.');
 let prev=-1;
 return raw.map(c=>{if(!c||typeof c!=='object'||typeof c.time!=='number'||!Number.isFinite(c.time)||c.time<0||c.time<=prev||c.time>86400||!Object.prototype.hasOwnProperty.call(POSES,c.pose))throw Error('Cue times must increase and poses must be supported.');prev=c.time;return {time:c.time,pose:c.pose,word:typeof c.word==='string'?c.word.slice(0,120):''};});
}
export function cueAt(cues,time){
 let lo=0,hi=cues.length-1,best=-1;while(lo<=hi){const m=(lo+hi)>>1;if(cues[m].time<=time){best=m;lo=m+1;}else hi=m-1;}return best<0?{pose:'rest',word:''}:cues[best];
}
