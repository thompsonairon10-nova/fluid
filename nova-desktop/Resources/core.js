export const MAX_TEXT=12000;
export function chunks(text,max=240){
 const trimmed=String(text??'').trim().slice(0,MAX_TEXT);
 if(!trimmed)return [];
 let result=[];
 for(const para of trimmed.split(/\n+/)){
  const words=para.trim().split(/\s+/).filter(Boolean);let line='';
  for(const word of words){
   if(word.length>max){if(line){result.push(line);line='';}for(let i=0;i<word.length;i+=max)result.push(word.slice(i,i+max));continue;}
   if(line&&line.length+word.length+1>max){result.push(line);line='';}
   line+=(line?' ':'')+word;
  }if(line)result.push(line);
 }return result;
}
export function indexAt(progress,length){return length?Math.min(length-1,Math.max(0,Math.floor(Math.max(0,Math.min(1,progress))*length))):0;}
export function durationFor(text){return Math.max(2200,Math.min(16000,text.split(/\s+/).length*350));}
export function rms(samples){let sum=0;for(const a of samples){const v=(a-128)/128;sum+=v*v;}return samples.length?Math.min(1,Math.sqrt(sum/samples.length)*3):0;}
