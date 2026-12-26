function providerIntent(text){
 const s=text.toLowerCase().trim().replace(/^(?:hey )?(?:nova[, ]+)?(?:please )?/,'').replace(/[.?!]+$/,'');
 if(/^(?:change|switch|choose|list|pick|show|select)(?: to)?(?: my| a| the)? (?:ai )?(?:models?|providers?)$/.test(s))return '*';
 const n=s.match(/^(?:change|switch|choose|show|use|select)(?: (?:the |my )?(?:model|provider))?(?: to)? ([\w -]+?)(?: models?| provider)?$/)?.[1]?.replace(/[ -]/g,'');
 if(!/^(?:openrouter|omniroute|openai|nvidia|ollama|glimmer|experiential|experientiallabs|google|gemini|anthropic|claude|opencode|opencodezen|deepseek|mistral|meta|xai|qwen)$/.test(n))return '';
 return ({gemini:'google',claude:'anthropic',opencodezen:'opencode',experientiallabs:'experiential',meta:'meta-llama',mistral:'mistralai'}[n]||n)
}
const modelsUI=(()=>{
 const add=(parent,tag,style,text='')=>{const n=document.createElement(tag);n.style.cssText=style;n.textContent=text;parent.append(n);return n};
 const box=add(document.body,'section','position:fixed;left:14px;top:46px;width:min(268px,45vw);background:#10151afa;color:#dbffff;border:1px solid #34434c;border-radius:15px;padding:11px;z-index:400;font:13px system-ui;pointer-events:auto');
 box.id='model-picker';box.hidden=true;
 const style='display:block;position:static;width:100%;height:30px;text-align:left;padding:3px;background:none;border:0;cursor:pointer;color:#beefed;font:12px system-ui;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;';
 const close=add(box,'button',style+'float:right;width:23px;font-size:18px','×'),back=add(box,'button',style+'width:calc(100% - 24px);font-weight:bold'),note=add(box,'div','font-size:11px;color:#b1c1c8;margin:5px 0;overflow-wrap:anywhere'),find=add(box,'input','width:100%;padding:7px;border:0;border-radius:7px;box-sizing:border-box;background:#273236;color:white;font:13px system-ui'),list=add(box,'div','height:min(210px,34vh);overflow:auto;margin-top:5px'),pad=add(list,'div','position:relative');
 find.placeholder='Search';close.ariaLabel='Close';
 let epoch=0,d,saving=false;
 const hide=()=>{if(!saving){epoch++;box.hidden=true}};
 close.onclick=hide;window.addEventListener('keydown',e=>{if(e.key==='Escape'&&!box.hidden){e.stopImmediatePropagation();hide()}},true);
 const names={openrouter:'OpenRouter',omniroute:'OmniRoute',ollama:'Ollama',glimmer:'Glimmer',nvidia:'NVIDIA',experiential:'Experiential Labs',opencode:'OpenCode'};
 function page(k){
 if(!d||saving)return;
 const all=k==='*',direct=Object.hasOwn(d.groups,k),src=direct?k:'openrouter';
 const ids=all?Object.keys(names):d.groups[src].filter(id=>direct||id.startsWith(k+'/'));
 const status=p=>d.missing.includes(p)?'Missing key':d.groups[p].length||'Unavailable';
 back.textContent=all?'Providers':'‹ '+(names[k]||k+' via OpenRouter');back.onclick=()=>page('*');find.value='';
 let rows=[];
 function paint(){
 pad.replaceChildren();let i=Math.floor(list.scrollTop/30);
 for(const id of rows.slice(i,i+12)){
 const b=add(pad,'button',style+'position:absolute;left:0;top:'+(30*i++)+'px',all?names[id]+'   ·   '+status(id):id);
 b.title=b.textContent;b.disabled=!all&&d.missing.includes(src);
 b.onmouseenter=b.onfocus=()=>b.style.background='#284042';b.onmouseleave=b.onblur=()=>b.style.background='transparent';
 b.onclick=async e=>{
 if(!e.isTrusted||saving||nativeBusy)return;if(all)return page(id);
 saving=true;note.textContent='Confirming…';
 try{
 const a=await native.catalog({provider:src,model:id}),r=await native.catalog('active');
 if([a,r].some(p=>p?.provider!==src||p.model!==id))throw Error();
 transcript.final('Active model · '+names[src]+' / '+id);syncTranscript();saving=false;hide()
 }catch{note.textContent='Selection unconfirmed.'}finally{saving=false}
 }
 }}
 find.oninput=()=>{
 rows=ids.filter(id=>id.toLowerCase().includes(find.value.toLowerCase()));
 note.textContent=(!all?(ids.length?rows.length+' models · ':'Catalog unavailable · '):'')+(d.missing.includes(src)&&!all?'Missing key':d.active?'Active · '+d.active.provider+' / '+d.active.model:'Choose a model');
 list.scrollTop=0;pad.style.height=rows.length*30+'px';paint()
 };list.onscroll=paint;find.oninput();find.focus()
 }
 async function open(k){
 const t=++epoch;d=null;box.hidden=false;back.textContent='Providers';note.textContent='Loading catalog…';pad.replaceChildren();find.value='';find.oninput=list.onscroll=null;
 transcript.final('Choose a model.');syncTranscript();void speakReply('Choose a model.');
 try{const x=await native.catalog();if(epoch!==t)return;d=x;d.groups.opencode??=[];page(k)}
 catch{if(epoch===t)note.textContent='Catalog unavailable.'}
 }
 return {hide,open}
})();
