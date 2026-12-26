export class SSEParser{
 #decoder=new TextDecoder('utf-8',{fatal:true});#buffer='';#event='';#data=[];#size=0;#frameSize=0;
 feed(bytes){
  this.#size+=bytes.byteLength;if(this.#size>8*1024*1024)throw Error('Stream limit exceeded');
  this.#buffer+=this.#decoder.decode(bytes,{stream:true});const out=[];
  if(this.#buffer.length>1_048_576)throw Error('SSE buffer exceeded');
  for(;;){
   const end=this.#buffer.indexOf('\n');if(end<0)break;
   const line=this.#buffer.slice(0,end).replace(/\r$/,'');this.#buffer=this.#buffer.slice(end+1);
   if(line===''){
    if(this.#data.length)out.push({name:this.#event||'message',data:this.#data.join('\n')});
    this.#event='';this.#data=[];this.#frameSize=0;
   }else if(!line.startsWith(':')){
    this.#frameSize+=line.length;if(this.#frameSize>1_048_576)throw Error('SSE event exceeded');
    const k=line.indexOf(':');const field=k<0?line:line.slice(0,k);const value=k<0?'':line.slice(k+1).replace(/^ /,'');
    if(field==='event')this.#event=value;else if(field==='data')this.#data.push(value);
   }
  }
  return out;
 }
}
