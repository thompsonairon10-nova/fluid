// Local-only message history. Never fabricate an assistant reply or network delivery.
export const MAX_MESSAGE=4000, MAX_HISTORY=30;
export function cleanMessage(text){
 const value=String(text??'').trim();
 if(!value)return {ok:false,error:'Enter a message first.'};
 if(value.length>MAX_MESSAGE)return {ok:false,error:'Messages must be 4,000 characters or fewer.'};
 return {ok:true,text:value};
}
export function appendMessage(history,text,now=Date.now()){
 const clean=cleanMessage(text);if(!clean.ok)return {history,error:clean.error};
 return {history:[...history,{role:'user',text:clean.text,time:now,status:'projected-locally'}].slice(-MAX_HISTORY),message:clean.text};
}
