import { readFile, writeFile, stat } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { resolve } from 'node:path';
import { verifyRenderer, verifyPackagedRenderer } from './build-contract.mjs';

const approvedPath = resolve('build/approved/index.html');
const fallbackPath = resolve('build/web/index.html');
const outputPath = resolve('build/web/index.html');
const marker = 'NOVA_LIVE_NARRATION_ENGINE_V1';
function refreshInlineScriptCsp(html) {
  const scripts = [...html.matchAll(/<script\b(?![^>]*\bsrc\s*=)[^>]*>([\s\S]*?)<\/script>/gi)];
  if (!scripts.length) throw new Error('Approved renderer has no inline scripts to authorize.');
  if (!/script-src\s+[^;]+/.test(html)) throw new Error('Renderer CSP has no script-src directive.');
  const hashes = scripts.map(([, source]) => `'sha256-${createHash('sha256').update(source, 'utf8').digest('base64')}'`);
  const next = html.replace(/script-src\s+[^;]+/, `script-src ${hashes.join(' ')}`);
  return next;
}
try {
  await stat(outputPath);
  const existing = await verifyPackagedRenderer(outputPath);
  if (existing.data.includes(marker)) {
    const refreshed = refreshInlineScriptCsp(existing.data);
    if (refreshed !== existing.data) await writeFile(outputPath, refreshed);
    console.log(`Verified existing approved renderer (${existing.digest}); refreshed its inline script CSP and skipped reinjection.`);
    process.exit(0);
  }
} catch (error) {
  if (error.code !== 'ENOENT') throw error;
}
let sourcePath = approvedPath;
try { await stat(sourcePath); } catch { sourcePath = fallbackPath; }
const approved = await verifyRenderer(sourcePath);
let html = await readFile(sourcePath, 'utf8');
if ((await readFile(sourcePath, 'utf8')).includes(marker)) {
  if (sourcePath !== outputPath) await writeFile(outputPath, refreshInlineScriptCsp(await readFile(sourcePath, 'utf8')));
  console.log('Renderer already includes the narration engine; skipped reinjection.');
  process.exit(0);
}
const slashPickerCss = '.slash-menu{position:fixed;left:50%;bottom:calc(env(safe-area-inset-bottom) + 82px);transform:translateX(-50%);width:min(calc(100% - 24px),720px);max-height:min(46vh,360px);overflow:auto;padding:6px;background:#111718f5;border:1px solid #3a4b4e;border-radius:14px;box-shadow:0 14px 44px #000d;z-index:20;backdrop-filter:blur(12px)}.slash-menu[hidden]{display:none}.slash-menu-header{padding:7px 10px;color:#9eafb3;font-size:11px;letter-spacing:.04em;text-transform:uppercase}.slash-menu-item{display:grid;grid-template-columns:auto 1fr;gap:3px 10px;width:100%;padding:8px 10px;border:0;border-radius:8px;background:transparent;color:#eaf6f5;text-align:left;cursor:pointer;font:inherit}.slash-menu-item:hover,.slash-menu-item[aria-selected="true"]{background:#263b3d}.slash-menu-item .slash-command{color:#91e5df;font:600 13px ui-monospace,SFMono-Regular,Menlo,monospace}.slash-menu-item .slash-type{color:#9aabb0;font-size:11px}.slash-menu-item .slash-detail{grid-column:2;color:#91a2a5;font-size:11px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}';
const settingsCss = '.nova-settings-trigger{position:fixed;left:22px;bottom:20px;z-index:35;width:42px;height:42px;display:grid;place-items:center;padding:0;border:0;border-radius:0;background:transparent;color:#c9d5d3;box-shadow:none;cursor:pointer;font:22px/1 system-ui}.nova-settings-trigger:hover{color:#9ce9e1}.nova-settings-trigger:focus-visible{color:#9ce9e1;outline:2px solid #74cfc5;outline-offset:3px}.nova-settings-backdrop{position:fixed;inset:0;z-index:40;display:grid;place-items:center;padding:18px;background:#0009;backdrop-filter:blur(5px)}.nova-settings-backdrop[hidden]{display:none}.nova-settings-panel{width:min(520px,calc(100vw - 28px));max-height:min(82vh,680px);overflow:auto;padding:22px;border:1px solid #343d3e;border-radius:18px;background:#101313f5;color:#edf3f2;box-shadow:0 24px 80px #000c;font:14px/1.5 system-ui,-apple-system,sans-serif}.nova-settings-head{display:flex;align-items:center;justify-content:space-between;gap:12px;margin:0 0 18px}.nova-settings-head h2{margin:0;font-size:20px;font-weight:600}.nova-settings-close,.nova-settings-action{border:1px solid #394445;border-radius:9px;background:#192021;color:#e5eeed;padding:8px 12px;font:inherit;cursor:pointer}.nova-settings-close{width:36px;height:36px;padding:0;font-size:20px}.nova-settings-action:hover,.nova-settings-close:hover{border-color:#80d8d0;background:#202c2d}.nova-settings-action:disabled{opacity:.5;cursor:default}.nova-settings-section{padding:15px 0;border-top:1px solid #293131}.nova-settings-section h3{margin:0 0 10px;font-size:14px;font-weight:600;color:#cde4e1}.nova-settings-label{display:block;margin:10px 0 5px;color:#aebbb9;font-size:12px}.nova-settings-select,.nova-settings-key{width:100%;min-height:40px;padding:9px 11px;border:1px solid #394445;border-radius:9px;background:#0b0f0f;color:#f0f5f4;font:inherit}.nova-settings-row{display:flex;gap:8px;align-items:center;margin-top:10px}.nova-settings-note{min-height:20px;margin:7px 0 0;color:#9aa8a6;font-size:12px}.nova-settings-check{display:flex;align-items:flex-start;gap:10px;color:#e4ecea}.nova-settings-check input{width:18px;height:18px;margin:2px 0 0;accent-color:#82d8d0}.nova-settings-status{color:#8edbd3}.nova-settings-error{color:#f2a2a2}@media(max-width:560px){.nova-settings-trigger{left:12px;bottom:82px;width:38px;height:38px}.nova-settings-panel{padding:17px}}';
const settingsBridge = String.raw`
(()=>{
 const settingsStyle=document.createElement('style');settingsStyle.textContent=__SETTINGS_CSS__;document.head.append(settingsStyle);
 const trigger=document.createElement('button');trigger.type='button';trigger.className='nova-settings-trigger';trigger.setAttribute('aria-label','Settings');trigger.title='Settings';trigger.textContent='⚙';document.body.append(trigger);
 const backdrop=document.createElement('div');backdrop.className='nova-settings-backdrop';backdrop.hidden=true;backdrop.setAttribute('aria-hidden','true');
 const panel=document.createElement('section');panel.className='nova-settings-panel';panel.setAttribute('role','dialog');panel.setAttribute('aria-modal','true');panel.setAttribute('aria-labelledby','nova-settings-title');
 const header=document.createElement('header');header.className='nova-settings-head';const title=document.createElement('h2');title.id='nova-settings-title';title.textContent='Settings';const close=document.createElement('button');close.type='button';close.className='nova-settings-close';close.setAttribute('aria-label','Close settings');close.textContent='×';header.append(title,close);panel.append(header);
 const providerSection=document.createElement('section');providerSection.className='nova-settings-section';const providerTitle=document.createElement('h3');providerTitle.textContent='Model provider';providerSection.append(providerTitle);
 const providerLabel=document.createElement('label');providerLabel.className='nova-settings-label';providerLabel.textContent='Provider';const provider=document.createElement('select');provider.className='nova-settings-select';providerLabel.append(provider);providerSection.append(providerLabel);
 const modelLabel=document.createElement('label');modelLabel.className='nova-settings-label';modelLabel.textContent='Model';const model=document.createElement('select');model.className='nova-settings-select';modelLabel.append(model);providerSection.append(modelLabel);
 const modelRow=document.createElement('div');modelRow.className='nova-settings-row';const refresh=document.createElement('button');refresh.type='button';refresh.className='nova-settings-action';refresh.textContent='Refresh models';const apply=document.createElement('button');apply.type='button';apply.className='nova-settings-action';apply.textContent='Use model';modelRow.append(refresh,apply);providerSection.append(modelRow);
 const providerNote=document.createElement('p');providerNote.className='nova-settings-note';providerSection.append(providerNote);panel.append(providerSection);
 const keySection=document.createElement('section');keySection.className='nova-settings-section';const keyTitle=document.createElement('h3');keyTitle.textContent='API key';const keyLabel=document.createElement('label');keyLabel.className='nova-settings-label';keyLabel.textContent='New key';const key=document.createElement('input');key.type='password';key.className='nova-settings-key';key.autocomplete='new-password';key.spellcheck=false;key.setAttribute('aria-label','API key');keyLabel.append(key);const keyRow=document.createElement('div');keyRow.className='nova-settings-row';const saveKey=document.createElement('button');saveKey.type='button';saveKey.className='nova-settings-action';saveKey.textContent='Save key';const clearKey=document.createElement('button');clearKey.type='button';clearKey.className='nova-settings-action';clearKey.textContent='Remove key';keyRow.append(saveKey,clearKey);const keyNote=document.createElement('p');keyNote.className='nova-settings-note';keySection.append(keyTitle,keyLabel,keyRow,keyNote);panel.append(keySection);
 const voiceSection=document.createElement('section');voiceSection.className='nova-settings-section';const voiceTitle=document.createElement('h3');voiceTitle.textContent='Voice';const fishKeyRow=document.createElement('div');fishKeyRow.className='nova-settings-row';const setFishKey=document.createElement('button');setFishKey.type='button';setFishKey.className='nova-settings-action';setFishKey.textContent='Set Fish Audio key';const removeFishKey=document.createElement('button');removeFishKey.type='button';removeFishKey.className='nova-settings-action';removeFishKey.textContent='Remove Fish key';fishKeyRow.append(setFishKey,removeFishKey);const fishVoiceRow=document.createElement('div');fishVoiceRow.className='nova-settings-row';const changeFishVoice=document.createElement('button');changeFishVoice.type='button';changeFishVoice.className='nova-settings-action';changeFishVoice.textContent='Change Fish voice ID';fishVoiceRow.append(changeFishVoice);const speedLabel=document.createElement('label');speedLabel.className='nova-settings-label';speedLabel.textContent='Voice speed';const speed=document.createElement('input');speed.type='range';speed.min='0.75';speed.max='1.5';speed.step='0.05';speed.value=localStorage.getItem('nova-voice-speed')||'1.1';speed.style.width='100%';const speedValue=document.createElement('output');speedValue.textContent=Number(speed.value).toFixed(2)+'×';speedLabel.append(speed);const speedHints=document.createElement('div');speedHints.className='nova-settings-row';speedHints.style.justifyContent='space-between';for(const text of ['Slower','Normal','Faster']){const hint=document.createElement('span');hint.className='nova-settings-note';hint.textContent=text;speedHints.append(hint)}const voiceRow=document.createElement('div');voiceRow.className='nova-settings-row';const testVoice=document.createElement('button');testVoice.type='button';testVoice.className='nova-settings-action';testVoice.textContent='Test voice';const resetVoice=document.createElement('button');resetVoice.type='button';resetVoice.className='nova-settings-action';resetVoice.textContent='Reset';voiceRow.append(testVoice,resetVoice);const voiceNote=document.createElement('p');voiceNote.className='nova-settings-note';voiceSection.append(voiceTitle,fishKeyRow,fishVoiceRow,speedLabel,speedValue,speedHints,voiceRow,voiceNote);panel.append(voiceSection);
 const approvalSection=document.createElement('section');approvalSection.className='nova-settings-section';const approvalTitle=document.createElement('h3');approvalTitle.textContent='Approval gates';const approvalLabel=document.createElement('label');approvalLabel.className='nova-settings-check';const approval=document.createElement('input');approval.type='checkbox';const approvalText=document.createElement('span');approvalText.textContent='Ask me before sensitive or destructive actions';approvalLabel.append(approval,approvalText);const approvalNote=document.createElement('p');approvalNote.className='nova-settings-note';const saveApproval=document.createElement('button');saveApproval.type='button';saveApproval.className='nova-settings-action';saveApproval.textContent='Save approval setting';approvalSection.append(approvalTitle,approvalLabel,approvalNote,saveApproval);panel.append(approvalSection);backdrop.append(panel);document.body.append(backdrop);
 let settingsState=null,groups={},active=null;
 const note=(element,text,error=false)=>{element.textContent=String(text||'');element.classList.toggle('nova-settings-error',!!error);element.classList.toggle('nova-settings-status',!error&&!!text)};
 function selectedProvider(){return provider.value}
 function paintModels(){const id=selectedProvider();const list=Array.isArray(groups[id])?groups[id]:[];model.replaceChildren();for(const item of list){const option=document.createElement('option');option.value=typeof item==='string'?item:item.id;option.textContent=typeof item==='string'?item:item.name||item.id;model.append(option)}const preferred=active?.provider===id?active.model:'';if(preferred&&list.some(item=>(typeof item==='string'?item:item.id)===preferred))model.value=preferred;apply.disabled=!model.value;const item=settingsState?.providers?.find(entry=>entry.id===id);keySection.hidden=!item?.requiresKey;note(providerNote,list.length?String(list.length)+' models available.':item?.requiresKey&&!item.hasKey?'Add an API key, then refresh models.':'No models found. Check the provider and try Refresh models.');note(keyNote,item?.requiresKey?(item.hasKey?'A key is configured ('+(item.keySource||'unknown source')+'). Its value stays hidden.':'No key is configured for this provider.'):'This local provider does not use an API key.');}
 async function refreshModels(){refresh.disabled=true;note(providerNote,'Loading available models…');try{const result=await native.catalog();groups=result?.groups||{};active=result?.active||active;paintModels();if(result?.errors?.includes(selectedProvider()))note(providerNote,'Could not reach this provider. Check its key and connection, then retry.',true)}catch(error){note(providerNote,error?.message||'Could not load models.',true)}finally{refresh.disabled=false}}
 async function loadSettings(){try{settingsState=await native.settings();provider.replaceChildren();for(const item of settingsState.providers){const option=document.createElement('option');option.value=item.id;option.textContent=item.label;provider.append(option)}active=await native.catalog('active');const providerId=active?.provider||settingsState.active?.provider;provider.value=providerId==='local'?(String(settingsState.active?.base||'').includes(':8080')?'glimmer':'ollama'):providerId||'openrouter';if(![...provider.options].some(option=>option.value===provider.value))provider.value='openrouter';approval.checked=settingsState.requireOwnerApproval!==false;note(approvalNote,approval.checked?'Sensitive actions pause for your approval.':'Sensitive actions may run without an approval prompt.');await refreshModels()}catch(error){note(providerNote,error?.message||'Settings could not be loaded.',true)}}
 async function refreshVoiceStatus(){try{const state=await native.voice('fish-status');note(voiceNote,state.configured?'Fish Audio ready · '+state.model:'Fish Audio key missing · browser voice fallback active',!state.configured)}catch{note(voiceNote,'Voice status could not be checked.',true)}}
 setFishKey.addEventListener('click',async()=>{setFishKey.disabled=true;try{await native.voice('fish-configure');await refreshVoiceStatus();note(voiceNote,'Fish Audio key saved privately on this Mac.')}catch(error){note(voiceNote,error?.message||'Fish Audio key could not be saved.',true)}finally{setFishKey.disabled=false}});
 changeFishVoice.addEventListener('click',async()=>{changeFishVoice.disabled=true;try{await native.voice('fish-set-voice');await refreshVoiceStatus();note(voiceNote,'Fish voice ID saved privately on this Mac.')}catch(error){note(voiceNote,error?.message||'Fish voice ID could not be saved.',true)}finally{changeFishVoice.disabled=false}});
 removeFishKey.addEventListener('click',async()=>{removeFishKey.disabled=true;try{await native.voice('fish-clear');await refreshVoiceStatus();note(voiceNote,'Fish Audio key removed from private settings.')}catch(error){note(voiceNote,error?.message||'Fish Audio key could not be removed.',true)}finally{removeFishKey.disabled=false}});
 speed.addEventListener('input',()=>{speedValue.textContent=Number(speed.value).toFixed(2)+'×';localStorage.setItem('nova-voice-speed',speed.value)});
 testVoice.addEventListener('click',()=>{if(typeof speakReply==='function')void speakReply('[calm] Hi, this is Nova. Voice check complete.');else note(voiceNote,'Voice playback is unavailable.',true)});
 resetVoice.addEventListener('click',()=>{speed.value='1.1';speed.dispatchEvent(new Event('input'));note(voiceNote,'Voice speed reset to 1.1×.')});
 function openSettings(){backdrop.hidden=false;backdrop.setAttribute('aria-hidden','false');void loadSettings();void refreshVoiceStatus();close.focus()}
 function closeSettings(){backdrop.hidden=true;backdrop.setAttribute('aria-hidden','true');trigger.focus()}
 trigger.addEventListener('click',openSettings);close.addEventListener('click',closeSettings);backdrop.addEventListener('click',event=>{if(event.target===backdrop)closeSettings()});document.addEventListener('keydown',event=>{if(!backdrop.hidden&&event.key==='Escape'){event.preventDefault();closeSettings()}});
 provider.addEventListener('change',paintModels);refresh.addEventListener('click',()=>void refreshModels());
 apply.addEventListener('click',async()=>{try{const result=await native.catalog({provider:selectedProvider(),model:model.value});active=result;note(providerNote,'Model selection saved for Nova Desktop.')}catch(error){note(providerNote,error?.message||'Model could not be selected.',true)}});
 saveKey.addEventListener('click',async()=>{const value=key.value;if(!value.trim()){note(keyNote,'Enter a key first.',true);return}saveKey.disabled=true;try{await native.saveProviderKey(selectedProvider(),value);key.value='';settingsState=await native.settings();await refreshModels();note(keyNote,'Key saved in Powers Vault.')}catch(error){note(keyNote,error?.message||'Key could not be saved.',true)}finally{saveKey.disabled=false}});
 clearKey.addEventListener('click',async()=>{clearKey.disabled=true;try{await native.saveProviderKey(selectedProvider(),'');settingsState=await native.settings();await refreshModels();note(keyNote,'Saved key removed from Powers Vault.')}catch(error){note(keyNote,error?.message||'Key could not be removed.',true)}finally{clearKey.disabled=false}});
 saveApproval.addEventListener('click',async()=>{saveApproval.disabled=true;try{const result=await native.setApprovalRequired(approval.checked);settingsState.requireOwnerApproval=result.requireOwnerApproval;note(approvalNote,result.requireOwnerApproval?'Sensitive actions pause for your approval.':'Sensitive actions may run without an approval prompt.')}catch(error){note(approvalNote,error?.message||'Approval setting could not be saved.',true);approval.checked=settingsState?.requireOwnerApproval!==false}finally{saveApproval.disabled=false}});
})();
`;
const settingsBridgeCode = settingsBridge.replace('__SETTINGS_CSS__', JSON.stringify(settingsCss));
const browserControlCss = '.stage.browser-live .scene{width:100%;height:100%;margin:0;padding:0;justify-self:center;z-index:1}.stage.browser-live #browser-window{position:absolute;z-index:4;left:calc((100% - min(29vw,355px) - 20px)/2);top:50%;transform:translate(-50%,-50%);width:min(760px,calc(100% - min(29vw,355px) - 40px));height:min(480px,calc(100% - 52px));min-width:min(320px,calc(100vw - 24px));min-height:min(220px,calc(100% - 24px));overflow:hidden;border:1px solid #ffffff32;border-radius:16px;background:#050607;box-shadow:0 14px 48px #0009;transition:width 220ms ease,height 220ms ease,left 220ms ease,top 220ms ease,transform 220ms ease}.stage.browser-live.browser-expanded #browser-window{left:50%;top:50%;width:calc(100% - 24px);height:calc(100% - 24px)}@media(max-width:700px){.stage.browser-live #browser-window{left:50%;width:calc(100% - 24px);height:min(430px,calc(100% - 48px))}}@media(prefers-reduced-motion:reduce){.stage.browser-live #browser-window{transition:none}}#browser-surface{position:relative;width:100%;height:100%;min-width:0;min-height:0;display:grid;place-items:center;overflow:hidden;outline:none}#browser-surface[data-owner="you"]{cursor:crosshair}#browser-surface img{width:100%;height:100%;max-width:100%;max-height:100%;object-fit:contain}#browser-pointer{position:absolute;z-index:8;display:none;transform:translate(-2px,-2px);pointer-events:none;filter:drop-shadow(1px 2px 3px #000)}#browser-pointer[data-visible="true"]{display:block}#browser-pointer svg{display:block;width:22px;height:29px}#browser-pointer span{position:absolute;left:13px;top:19px;padding:2px 6px;border:1px solid #ffffff55;border-radius:8px;background:#111e;color:#fff;font:600 10px/1.2 system-ui;white-space:nowrap}#browser-pointer[data-owner="you"] span{background:#176d76;border-color:#9cfff2}.browser-controls{position:absolute;z-index:9;top:10px;right:10px;display:flex;align-items:center;gap:6px;padding:6px 8px;border:1px solid #ffffff2b;border-radius:18px;background:#090d12e8;color:#e7eef2;box-shadow:0 4px 18px #0008;font:12px/1.2 system-ui;backdrop-filter:blur(8px)}.browser-controls[hidden]{display:none}.browser-controls button{border:1px solid #5b7479;border-radius:13px;background:#152326;color:#ddfbf7;padding:5px 10px;font:600 12px/1.2 system-ui;cursor:pointer}.browser-controls button:hover,.browser-controls button:focus-visible{border-color:#9ce9e1;outline:none}.browser-controls button:disabled{opacity:.6;cursor:wait}.browser-controls[data-owner="you"]{border-color:#50bfb4}.browser-controls output{color:#afbec3;white-space:nowrap}';
const browserWorkBridge = String.raw`
(()=>{
 const style=document.createElement('style');style.textContent=__BROWSER_CSS__;document.head.append(style);
 const image=document.getElementById('live-browser'),scene=image?.closest('.scene');if(!image||!scene)return;
 const windowFrame=document.createElement('section');windowFrame.id='browser-window';windowFrame.setAttribute('aria-label','Live browser');windowFrame.hidden=true;
 const surface=document.createElement('div');surface.id='browser-surface';surface.tabIndex=-1;surface.hidden=true;image.replaceWith(surface);surface.append(image);windowFrame.append(surface);
 const pointer=document.createElement('div');pointer.id='browser-pointer';pointer.setAttribute('aria-hidden','true');pointer.innerHTML='<svg viewBox="0 0 24 32"><path d="M3 2v23l5.8-5.5 4 9 3.5-1.6-4.2-8.8 8-.5z" fill="#fff" stroke="#131722" stroke-width="1.6" stroke-linejoin="round"/></svg><span>NOVA</span>';surface.append(pointer);
 const controls=document.createElement('div');controls.className='browser-controls';controls.hidden=true;const owner=document.createElement('output');owner.textContent='NOVA is working';const sizeButton=document.createElement('button');sizeButton.type='button';sizeButton.textContent='Expand';sizeButton.setAttribute('aria-label','Expand browser');const handoff=document.createElement('button');handoff.type='button';handoff.textContent='Take over';controls.append(owner,sizeButton,handoff);windowFrame.append(controls);stage.append(windowFrame);
 let taken=false,down=false,heldButton='left',lastMove=0,inputChain=Promise.resolve();
 let expanded=false;
 function setExpanded(value){expanded=!!value;stage.classList.toggle('browser-expanded',expanded);sizeButton.textContent=expanded?'Restore':'Expand';sizeButton.setAttribute('aria-label',expanded?'Restore browser size':'Expand browser')}
 sizeButton.addEventListener('click',()=>setExpanded(!expanded));
 function point(event){const rect=image.getBoundingClientRect(),nw=image.naturalWidth||rect.width,nh=image.naturalHeight||rect.height;if(!rect.width||!rect.height)return null;const scale=Math.min(rect.width/nw,rect.height/nh),w=nw*scale,h=nh*scale,ox=(rect.width-w)/2,oy=(rect.height-h)/2,x=(event.clientX-rect.left-ox)/w,y=(event.clientY-rect.top-oy)/h;if(x<0||x>1||y<0||y>1)return null;return{x,y,left:ox+x*w,top:oy+y*h}}
 function draw(value){if(!value||!Number.isFinite(value.x)||!Number.isFinite(value.y)){pointer.dataset.visible='false';return}const rect=image.getBoundingClientRect(),nw=image.naturalWidth||rect.width,nh=image.naturalHeight||rect.height,scale=Math.min(rect.width/nw,rect.height/nh);pointer.style.left=((rect.width-nw*scale)/2+value.x*nw*scale)+'px';pointer.style.top=((rect.height-nh*scale)/2+value.y*nh*scale)+'px';pointer.dataset.owner=value.owner==='you'?'you':'nova';pointer.firstElementChild?.nextElementSibling&&(pointer.lastElementChild.textContent=value.owner==='you'?'YOU':'NOVA');pointer.dataset.visible='true'}
 function setOwner(value){taken=!!value;surface.dataset.owner=taken?'you':'nova';surface.tabIndex=taken?0:-1;controls.dataset.owner=taken?'you':'nova';owner.textContent=taken?'You have control':'NOVA is working';handoff.textContent=taken?'Return to Nova':'Take over';if(taken)surface.focus({preventScroll:true})}
 function send(payload,important=false){if(!taken)return Promise.resolve(null);if(payload.type==='move'&&!important&&performance.now()-lastMove<35)return Promise.resolve(null);if(payload.type==='move')lastMove=performance.now();inputChain=inputChain.then(()=>native?.browserControl?.('input',payload)).then(result=>{if(result?.ok===false)owner.textContent=String(result.error||'Input unavailable').slice(0,90);return result}).catch(error=>{owner.textContent=String(error?.message||'Input unavailable').slice(0,90);return null});return inputChain}
 handoff.addEventListener('click',async()=>{handoff.disabled=true;owner.textContent=taken?'Returning control…':'Taking control…';try{if(taken&&down){down=false;await send({type:'up',key:heldButton},true);await inputChain}const result=await native?.browserControl?.(taken?'return':'takeover');if(result?.ok===true)setOwner(!taken);else owner.textContent=String(result?.error||'Browser control unavailable').slice(0,90)}catch(error){owner.textContent=String(error?.message||'Browser control unavailable').slice(0,90)}finally{handoff.disabled=false}});
 surface.addEventListener('pointermove',event=>{if(!taken)return;const p=point(event);if(!p)return;draw({x:p.x,y:p.y,owner:'you'});void send({type:'move',x:p.x,y:p.y})});
 surface.addEventListener('pointerdown',event=>{if(!taken)return;const p=point(event);if(!p)return;event.preventDefault();surface.focus({preventScroll:true});surface.setPointerCapture(event.pointerId);down=true;heldButton=event.button===2?'right':'left';draw({x:p.x,y:p.y,owner:'you'});void send({type:'move',x:p.x,y:p.y},true);void send({type:'down',x:p.x,y:p.y,key:heldButton},true)});
 surface.addEventListener('pointerup',event=>{if(!taken||!down)return;const p=point(event);event.preventDefault();down=false;if(p)draw({x:p.x,y:p.y,owner:'you'});void send({type:'up',...(p?{x:p.x,y:p.y}:{}),key:heldButton},true)});
 surface.addEventListener('pointercancel',event=>{if(!taken||!down)return;const p=point(event);down=false;void send({type:'up',...(p?{x:p.x,y:p.y}:{}),key:heldButton},true)});
 surface.addEventListener('contextmenu',event=>{if(taken)event.preventDefault()});
 surface.addEventListener('wheel',event=>{if(!taken)return;event.preventDefault();const p=point(event);void send({type:'scroll',...(p?{x:p.x,y:p.y}:{}),deltaY:Math.max(-1800,Math.min(1800,event.deltaY))},true)},{passive:false});
 surface.addEventListener('keydown',event=>{if(!taken)return;if(event.key.length===1&&!event.metaKey&&!event.ctrlKey&&!event.altKey){event.preventDefault();void send({type:'type',text:event.key},true);return}const names={Enter:'Enter',Tab:'Tab',Escape:'Escape',Backspace:'Backspace',Delete:'Delete',ArrowLeft:'ArrowLeft',ArrowRight:'ArrowRight',ArrowUp:'ArrowUp',ArrowDown:'ArrowDown',' ':'Space'};let key=names[event.key];if(key&&(event.metaKey||event.ctrlKey||event.altKey||event.shiftKey))key=(event.metaKey?'Meta+':event.ctrlKey?'Control+':event.altKey?'Alt+':event.shiftKey?'Shift+':'')+key;if(key){event.preventDefault();void send({type:'press',key},true)}});
 surface.addEventListener('paste',event=>{if(!taken)return;const text=event.clipboardData?.getData('text');if(typeof text==='string'&&text.length){event.preventDefault();void send({type:'type',text:text.slice(0,1000)},true)}});
 window.__novaBrowserWork={frame:event=>{windowFrame.hidden=false;surface.hidden=false;controls.hidden=false;image.hidden=false;if(event?.pointer)draw(event.pointer);else if(!pointer.dataset.visible)draw({x:.5,y:.5,owner:taken?'you':'nova'})},close:()=>{if(down)void send({type:'up',key:heldButton},true);windowFrame.hidden=true;surface.hidden=true;controls.hidden=true;surface.blur();down=false;setOwner(false);setExpanded(false);pointer.dataset.visible='false'}};
})();
`;
const browserWorkBridgeCode = browserWorkBridge.replace('__BROWSER_CSS__', JSON.stringify(browserControlCss));
const messageToggleCode = String.raw`
(()=>{
 const button=document.createElement('button');button.type='button';button.id='messages-toggle';button.setAttribute('aria-expanded','true');
 button.style.cssText='position:fixed;top:14px;right:14px;z-index:35;width:42px;height:42px;display:grid;place-items:center;padding:0;border:0;border-radius:0;background:transparent;color:#c9d5d3;box-shadow:none;cursor:pointer';
 button.addEventListener('mouseenter',()=>{button.style.color='#9ce9e1'});button.addEventListener('mouseleave',()=>{button.style.color='#c9d5d3'});button.addEventListener('focus',()=>{button.style.color='#9ce9e1';button.style.outline='2px solid #74cfc5';button.style.outlineOffset='3px'});button.addEventListener('blur',()=>{button.style.color='#c9d5d3';button.style.outline='none'});
 const eyeOpen='<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>';
 const eyeClosed='<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="m3 3 18 18M10.6 6.2A10.8 10.8 0 0 1 12 6c6.4 0 10 6 10 6a16 16 0 0 1-3.1 3.8M6.2 6.2C3.5 8 2 12 2 12s3.6 6 10 6c1.4 0 2.7-.3 3.8-.8"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/></svg>';
 function update(){const visible=!!messagesVisible;button.dataset.visible=String(visible);button.innerHTML=visible?eyeOpen:eyeClosed;button.setAttribute('aria-expanded',String(visible));button.setAttribute('aria-label',visible?'Hide messages':'Show messages');button.title=visible?'Hide messages':'Show messages'}
 button.addEventListener('click',()=>{messagesVisible=!messagesVisible;syncTranscript();update()});
 document.body.append(button);update();
 const originalSyncTranscript=syncTranscript;
 syncTranscript=function(...args){const result=originalSyncTranscript.apply(this,args);update();return result};
})();
`;
const bridge = String.raw`
// ${marker}: preserve the approved 3D renderer and add only the requested desktop controls.
function copyMessageButton(row){
 const button=document.createElement('button');button.type='button';button.className='copy-message';button.style.cssText='appearance:none;display:inline-grid;place-items:center;width:26px;height:26px;margin:1px 0 0 7px;padding:0;border:0;border-radius:0;background:transparent;color:#b8c6c9;vertical-align:top;cursor:pointer;opacity:.95;font:inherit';button.setAttribute('aria-label','Copy message');button.title='Copy message';button.setAttribute('data-copy-message','');button.addEventListener('mouseenter',()=>{if(!button.dataset.copied)button.style.color='#eafffc'});button.addEventListener('mouseleave',()=>{if(!button.dataset.copied)button.style.color='#b8c6c9'});button.addEventListener('focus',()=>{button.style.outline='1px solid #90e3dc';button.style.outlineOffset='2px'});button.addEventListener('blur',()=>{button.style.outline='none';button.style.outlineOffset='0'});row.append(button);return button;
}
let transitionAudio=null;
async function unlockTransitionAudio(){try{const AudioCtor=window.AudioContext||window.webkitAudioContext;if(!AudioCtor)return;transitionAudio??=new AudioCtor();if(transitionAudio.state==='suspended')await transitionAudio.resume()}catch{}}
async function playTransitionSound(kind){await unlockTransitionAudio();if(!transitionAudio||transitionAudio.state!=='running')return;const now=transitionAudio.currentTime;const dissolve=kind==='dissolve';const oscillator=transitionAudio.createOscillator();const gain=transitionAudio.createGain();oscillator.type=dissolve?'sine':'triangle';oscillator.frequency.setValueAtTime(dissolve?620:180,now);oscillator.frequency.exponentialRampToValueAtTime(dissolve?120:760,now+(dissolve?.42:.32));gain.gain.setValueAtTime(.0001,now);gain.gain.exponentialRampToValueAtTime(.12,now+.025);gain.gain.exponentialRampToValueAtTime(.0001,now+(dissolve?.46:.36));oscillator.connect(gain).connect(transitionAudio.destination);oscillator.start(now);oscillator.stop(now+(dissolve?.48:.38));}
document.addEventListener('pointerdown',()=>void unlockTransitionAudio(),{passive:true});
async function copyTranscriptMessage(button){
 const row=button.closest('article');const content=row?.querySelector('p');if(!content)return;const text=content.textContent||'';if(!text)return;
 try{
  if(native?.copyText)await native.copyText(text);
  else if(navigator.clipboard?.writeText)await navigator.clipboard.writeText(text);
  else{const selection=window.getSelection();const range=document.createRange();range.selectNodeContents(content);selection.removeAllRanges();selection.addRange(range);document.execCommand('copy');selection.removeAllRanges();}
  button.dataset.copied='true';button.style.color='#90e3dc';button.setAttribute('aria-label','Copied');button.title='Copied';clearTimeout(Number(button.dataset.copyTimer));button.dataset.copyTimer=String(setTimeout(()=>{button.dataset.copied='';button.style.color='#b8c6c9';button.setAttribute('aria-label','Copy message');button.title='Copy message';},1400));
 }catch{button.dataset.copyError='true';button.style.color='#f0a5a5';button.setAttribute('aria-label','Copy failed');button.title='Copy failed';setTimeout(()=>{button.dataset.copyError='';button.style.color='#b8c6c9';button.setAttribute('aria-label','Copy message');button.title='Copy message';},1400);}
}
rail.addEventListener('click',event=>{const button=event.target.closest?.('[data-copy-message]');if(button)void copyTranscriptMessage(button);});
function linkifyTranscriptMessage(content,text){
 const value=String(text??''),rules=[
  ['url',/\bhttps?:\/\/[^\s<]+/gi,v=>v.replace(/[),.;!?]+$/,'')],
  ['email',/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi,v=>'mailto:'+v],
  ['phone',/(?<![\w])(?:\+?1[\s.-]?)?(?:\(\d{3}\)|\d{3})[\s.-]\d{3}[\s.-]\d{4}\b/g,v=>'tel:'+v.replace(/[^\d+]/g,'')],
  ['address',/\b\d{1,6}\s+[A-Za-z0-9.'-]+(?:\s+[A-Za-z0-9.'-]+){0,5}\s+(?:Street|St|Avenue|Ave|Road|Rd|Boulevard|Blvd|Drive|Dr|Lane|Ln|Way|Court|Ct|Place|Pl|Parkway|Pkwy|Highway|Hwy|Terrace|Ter|Circle|Cir)\b(?:,\s*[A-Za-z .'-]+(?:,\s*[A-Z]{2})?(?:\s+\d{5}(?:-\d{4})?)?)?/gi,v=>'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(v)],
  ['business',/\b[A-Z][\w&.'-]*(?:\s+[A-Z][\w&.'-]*){0,4}\s+(?:LLC|Inc\.?|Corporation|Corp\.?|Company|Co\.?|Cafe|Café|Restaurant|Hotel|Bank|Pharmacy|Market|Studio|Salon|Auto|Church|School|Hospital|Services|Realty|Real Estate)\b/g,v=>'https://www.google.com/search?q='+encodeURIComponent(v)]
 ];
 const hits=[];for(const [kind,re,make] of rules)for(const hit of value.matchAll(re))hits.push({start:hit.index,end:hit.index+hit[0].length,text:hit[0],kind,href:make(hit[0])});
 hits.sort((a,b)=>a.start-b.start||b.end-a.end);const selected=[];let end=0;for(const hit of hits)if(hit.start>=end){selected.push(hit);end=hit.end}
 content.replaceChildren();let cursor=0;for(const hit of selected){if(hit.start>cursor)content.append(document.createTextNode(value.slice(cursor,hit.start)));const link=document.createElement('a');link.className='message-link';link.href=hit.href;link.textContent=hit.text;link.dataset.linkKind=hit.kind;link.setAttribute('data-message-link','');link.title=hit.kind==='address'?'Open in Maps':hit.kind==='business'?'Search this business':'Open '+hit.kind;content.append(link);cursor=hit.end}if(cursor<value.length)content.append(document.createTextNode(value.slice(cursor)));
}
function renderTranscriptMessage(content,text){
 const clean=String(text??'').replace(/\[(?:calm|sarcastic|laughing|angry|whispering|emphasis|break|excited)\]/gi,'');const lines=clean.split(/\r?\n/);content.replaceChildren();let i=0;
 while(i<lines.length){
  if(!lines[i].trim()){i++;continue}
  if(/^\x60\x60\x60/.test(lines[i].trim())){const pre=document.createElement('pre');pre.className='message-code';i++;const code=[];while(i<lines.length&&!/^\x60\x60\x60/.test(lines[i].trim()))code.push(lines[i++]);if(i<lines.length)i++;pre.textContent=code.join('\n');content.append(pre);continue}
  const bullet=/^\s*[-*•]\s+/.test(lines[i]),numbered=/^\s*\d+[.)]\s+/.test(lines[i]);
  if(bullet||numbered){const list=document.createElement(numbered?'ol':'ul');list.className='message-list';while(i<lines.length&&(numbered?/^\s*\d+[.)]\s+/:/^\s*[-*•]\s+/).test(lines[i])){const item=document.createElement('li');linkifyTranscriptMessage(item,lines[i].replace(numbered?/^\s*\d+[.)]\s+/:/^\s*[-*•]\s+/,''));list.append(item);i++;}content.append(list);continue}
  const block=document.createElement('div');block.className='message-block';linkifyTranscriptMessage(block,lines[i]);content.append(block);i++;
 }
}
rail.addEventListener('click',event=>{const link=event.target.closest?.('[data-message-link]');if(!link)return;event.preventDefault();if(native?.openExternal)void native.openExternal(link.href);});
const transcriptCopyStyle=document.createElement('style');transcriptCopyStyle.textContent='.transcript article .copy-message{display:inline-grid;place-items:center;width:26px;height:26px;margin:1px 0 0 7px;padding:0;border:0;border-radius:0;background:transparent;color:#b8c6c9;vertical-align:top;cursor:pointer;opacity:.95;transition:color .16s ease}.transcript article .copy-message:hover,.transcript article .copy-message:focus-visible{color:#eafffc;opacity:1}.transcript article .copy-message:focus-visible{outline:1px solid #90e3dc;outline-offset:2px}.transcript article .copy-message:before{content:"⧉";font-size:19px;line-height:1;font-weight:500}.transcript article .copy-message[data-copied="true"]{color:#90e3dc}.transcript article .copy-message[data-copied="true"]:before{content:"✓";font-size:17px;font-weight:700}.transcript article .copy-message[data-copy-error="true"]{color:#f0a5a5}.transcript article .message-link{color:#8fe5df;text-decoration:underline;text-decoration-color:#4c8d89;text-underline-offset:2px;overflow-wrap:anywhere;cursor:pointer}.transcript article .message-link:hover,.transcript article .message-link:focus-visible{color:#d5fffb;text-decoration-color:#d5fffb}.transcript article .message-link:focus-visible{outline:1px solid #90e3dc;outline-offset:2px;border-radius:2px}';document.head.append(transcriptCopyStyle);
const transcriptFormatStyle=document.createElement('style');transcriptFormatStyle.textContent='.transcript article .message-block{margin:0 0 8px}.transcript article .message-block:last-child{margin-bottom:0}.transcript article .message-list{margin:0 0 8px;padding-left:22px}.transcript article .message-list:last-child{margin-bottom:0}.transcript article .message-list li{padding-left:3px;margin:2px 0}.transcript article .message-code{margin:8px 0;padding:9px 10px;overflow:auto;border:1px solid #29383b;border-radius:7px;background:#0b1113;color:#c8f1ec;font:12px/1.5 ui-monospace,SFMono-Regular,Menlo,monospace;text-align:left;white-space:pre-wrap}';document.head.append(transcriptFormatStyle);
const slashPickerStyle=document.createElement('style');slashPickerStyle.textContent=${JSON.stringify(slashPickerCss)};document.head.append(slashPickerStyle);
const slashPicker=(()=>{const menu=document.createElement('section');menu.id='slash-menu';menu.className='slash-menu';menu.setAttribute('role','listbox');menu.setAttribute('aria-label','Engines and skills');menu.hidden=true;document.body.append(menu);let items=[],visible=[],index=0,loaded=false,open=false;
 function close(){open=false;menu.hidden=true}
 function render(){const query=input.value.slice(1).toLowerCase();visible=items.filter(item=>(item.command+' '+item.label+' '+(item.detail||'')).toLowerCase().includes(query)).slice(0,80);menu.replaceChildren();if(!visible.length){close();return}index=Math.min(index,visible.length-1);open=true;menu.hidden=false;const header=document.createElement('div');header.className='slash-menu-header';header.textContent='Engines and skills - use up down or click';menu.append(header);visible.forEach((item,itemIndex)=>{const button=document.createElement('button');button.type='button';button.className='slash-menu-item';button.setAttribute('role','option');button.setAttribute('aria-selected',String(itemIndex===index));const command=document.createElement('span');command.className='slash-command';command.textContent='/'+item.command;const type=document.createElement('span');type.className='slash-type';type.textContent=item.command.startsWith('skill ')?'SKILL':'ENGINE';const detail=document.createElement('span');detail.className='slash-detail';detail.textContent=item.detail||'';button.append(command,type,detail);button.onmouseenter=()=>{index=itemIndex;render()};button.onclick=()=>{input.value='/'+item.command+' ';input.focus();close();buttonState()};menu.append(button)})}
 async function update(){if(!input.value.startsWith('/')||input.value.includes('\n')){close();return}if(!loaded){try{const catalog=await native?.slashCatalog?.();items=[...(catalog?.engines||[]),...(catalog?.skills||[])];loaded=true}catch{loaded=true}}index=0;render()}
 input.addEventListener('input',()=>void update());input.addEventListener('keydown',event=>{if(!open)return;if(event.key==='ArrowDown'||event.key==='ArrowUp'){event.preventDefault();index=(index+(event.key==='ArrowDown'?1:-1)+Math.max(1,visible.length))%Math.max(1,visible.length);render()}else if(event.key==='Enter'&&!event.shiftKey&&!event.isComposing){event.preventDefault();menu.querySelectorAll('.slash-menu-item')[index]?.click()}else if(event.key==='Escape'){event.preventDefault();close()}});return{close}})();
const transcriptSyncOriginal=syncTranscript;
syncTranscript=function(){transcriptSyncOriginal();for(const entry of transcript.items){if(entry.role!=='user'&&entry.role!=='powers')continue;const row=rows.get(entry.id);if(!row)continue;if(!row.querySelector('[data-copy-message]'))copyMessageButton(row);const content=row.querySelector('p');if(content&&(content.textContent!==entry.text||!content.querySelector('[data-message-link]')))renderTranscriptMessage(content,entry.text);}};
const narrationSpeechQueue=[];let narrationSpeechDraining=false;
function narrationPlainText(value){return String(value??'').normalize('NFKC').replace(/\`\`\`[\s\S]*?\`\`\`/g,' ').replace(/\`([^\`]*)\`/g,'$1').replace(/https?:\/\/\S+/gi,' web link ').replace(/[\u0000-\u001f\u007f]/g,' ').replace(/[^\p{L}\p{N}\s.,!?']/gu,' ').replace(/\s+/g,' ').trim().slice(0,900)}
async function drainNarrationSpeech(){if(narrationSpeechDraining)return;narrationSpeechDraining=true;try{while(narrationSpeechQueue.length&&!muted){await speakReply(narrationSpeechQueue.shift())}}finally{narrationSpeechDraining=false}}
function speakNarration(text){const clean=narrationPlainText(text);if(clean&&!muted){narrationSpeechQueue.push(clean);void drainNarrationSpeech()}}
function showNarration(event){
 const status=narrationPlainText(event.status||'running');const doing=narrationPlainText(event.doing);const why=narrationPlainText(event.why);const using=narrationPlainText(event.using);const progress=narrationPlainText(event.progress);const result=narrationPlainText(event.result);const error=narrationPlainText(event.error);const next=narrationPlainText(event.next);
 // Spoken-only work summaries: do not add narration cards, status rows, or
 // progress text to the conversation. The existing work/terminal windows
 // remain the visual activity surface; this event is voice-only.
 const spoken=[];if(status==='failed')spoken.push('This step failed');else if(status==='blocked')spoken.push('This step is blocked');else if(status==='cancelled')spoken.push('This step was cancelled');else if(status==='completed')spoken.push('This step completed');if(doing)spoken.push('I am '+doing);if(why)spoken.push('because '+why);if(using)spoken.push('I am using '+using);if(progress)spoken.push('Progress is '+progress);if(result)spoken.push('The result is '+result);if(error)spoken.push('The error is '+error);if(next)spoken.push('Next I will '+next);if(!spoken.length)spoken.push(narrationPlainText(event.speak)||'Starting the next step');speakNarration(spoken.join('. ')+'.');
}
`;
// Keep the idle scene moving until sound is ready. Animation frames must
// never block playback, including when macOS throttles a background window.
const begin = html.indexOf(' const parts=text.trim().match(', html.indexOf('async function speakReply'));
const end = html.indexOf(' const node=source=ctx.createBufferSource()', begin);
const playback = 'node.onended=resolve;node.start()';
if (begin < 0 || end < 0 || !html.includes(playback)) throw Error('Voice playback markers missing');
html = html.slice(0, begin) + String.raw`
 const reply=text.trim();
 const lead=liveSession && reply.length>48 && reply.slice(0,43).match(/^.{8,41}?[.!?,;:](?=\s)|^[\s\S]{16,42}(?=\s)/);
 const tail=reply.slice(lead?lead[0].length:0).trim();
 const parts=tail.match(liveSession?/[\s\S]{1,96}(?:\s|$)|[\s\S]{1,96}/g:/[\s\S]{1,360}(?:\s|$)|[\s\S]{1,360}/g)||[];
 if(lead)parts.unshift(lead[0]);
 stage.dataset.speech='loading';speaker.textContent='…';
 async function prepare(part){
   try{
     const result=await voice('fish-say',{text:part,speed:Number(localStorage.getItem('nova-voice-speed')||1.1)});
     if(id!==seq)return {};
     const raw=result?.audio??result;return {audio:await ctx.decodeAudioData(new Uint8Array(raw).buffer),playbackRate:Number(result?.playbackRate)||1,voiceSource:result?.source||'fish'};
   }catch(error){return {error}}
 }
 function browserSpeak(text,id){return new Promise((resolve,reject)=>{const clean=String(text).replace(/\[[^\]]{1,32}\]/g,'').trim();if(!clean||!('speechSynthesis'in window)){reject(Error('Browser speech is unavailable'));return}const utterance=new SpeechSynthesisUtterance(clean);const voices=speechSynthesis.getVoices();utterance.voice=voices.find(item=>/^en[-_]/i.test(item.lang)&&/natural|premium|enhanced/i.test(item.name))||voices.find(item=>/^en[-_]/i.test(item.lang))||null;utterance.rate=Number(localStorage.getItem('nova-voice-speed')||1.1);utterance.pitch=.72;utterance.onstart=()=>{speakingAudio=true;manualDisplay=true;holdMouth=true;speechBuffer=null;speechStartedAt=ctx.currentTime;stage.dataset.speech='playing'};utterance.onend=()=>resolve();utterance.onerror=()=>reject(Error('Browser speech could not play'));speechSynthesis.speak(utterance)})}
 let ready=prepare(parts[0]);
 for(let index=0;index<parts.length;index++){
   const {audio,error,playbackRate,voiceSource}=await ready;
   if(id!==seq)return;
   if(!audio){stage.dataset.voiceFallback='browser';await browserSpeak(parts[index],id);if(id!==seq)return;continue}
   speakingAudio=true;manualDisplay=true;holdMouth=true;stage.dataset.voiceProvider=voiceSource||'fish';homeMode=startupHome.choose('liquid');
` + html.slice(end);
html=html.replace(playback, playback+';if(index+1<parts.length)ready=prepare(parts[index+1])');
const audioStateMarker="let muted=localStorage.getItem('nova-voice-muted')==='true',ctx,source,meter,buf,seq=0,speakingAudio=false,mirror=false,recorder=null,stream=null;";
html=html.replace('let muted=false,ctx,source,meter,buf,seq=0,speakingAudio=false,mirror=false,recorder=null,stream=null;',audioStateMarker);
if(!html.includes(audioStateMarker))throw Error('Audio state marker missing');
html=html.replace(audioStateMarker,audioStateMarker+'\nlet speechBuffer=null,speechStartedAt=0,speechMouth=[.245,.012];');
const silenceMarker="function silence(){seq++;source?.stop();source=null;meter=null;speakingAudio=false;voice('stop').catch(()=>{});holdMouth=false;manualDisplay=false;reset();stage.dataset.speech='idle'}";
if(!html.includes(silenceMarker))throw Error('Speech silence marker missing');
html=html.replace(silenceMarker,"function silence(){seq++;source?.stop();source=null;meter=null;speechBuffer=null;speakingAudio=false;voice('stop').catch(()=>{});holdMouth=false;manualDisplay=false;reset();stage.dataset.speech='idle'}");
const playbackBufferMarker='node.buffer=audio;node.connect(meter).connect(gain).connect(ctx.destination);';
if(!html.includes(playbackBufferMarker))throw Error('Speech buffer marker missing');
html=html.replace(playbackBufferMarker,'node.buffer=audio;node.playbackRate.value=playbackRate||1;node.connect(meter).connect(gain).connect(ctx.destination);speechBuffer=audio;speechStartedAt=ctx.currentTime;speechMouth=[.245,.012];');
const mouthCue=`function speechMouthCue(){
 if(!ctx)return speechMouth;if(!speechBuffer){const t=ctx.currentTime-speechStartedAt,amp=.08+Math.abs(Math.sin(t*7.4))*0.27;const open=.012+amp*.22;speechMouth[0]+=(.245-speechMouth[0])*.35;speechMouth[1]+=(open-speechMouth[1])*.35;stage.dataset.amplitude=amp.toFixed(3);return speechMouth}
 const data=speechBuffer.getChannelData(0),rate=speechBuffer.sampleRate;
 const center=Math.min(data.length-1,Math.max(0,Math.floor((ctx.currentTime-speechStartedAt)*rate*(source?.playbackRate?.value||1))));
 const half=Math.max(96,Math.floor(rate*.012)),from=Math.max(0,center-half),to=Math.min(data.length,center+half);
 let sum=0,crossings=0,previous=0,count=0;
 for(let i=from;i<to;i++){const value=data[i];sum+=value*value;if(i>from&&((value>=0)!==(previous>=0)))crossings++;previous=value;count++}
 const amp=Math.min(1,Math.sqrt(sum/Math.max(1,count))*7),hz=crossings*rate/(2*Math.max(1,count));
 const pose=amp<.025?'rest':hz>1800?'SZ':hz<500?(amp>.22?'O':'U'):(amp>.34?'AI':'E'),target=POSES[pose]||POSES.rest;
 const desiredOpen=target[1]*(.45+amp*.75),desiredWidth=target[0];
 speechMouth[0]+=((desiredWidth)-speechMouth[0])*.82;speechMouth[1]+=((desiredOpen)-speechMouth[1])*.82;
 stage.dataset.amplitude=amp.toFixed(3);stage.dataset.mouthClock=(ctx.currentTime-speechStartedAt).toFixed(3);
 return speechMouth;
}`;
const mouthRenderMarker='if(speakingAudio){const amp=level();simulated.setForm(visualForm,.245-.075*amp,.008+.113*amp)}else simulated.setForm(visualForm,mouth[0],rising&&running?.09:mouth[1]);';
if(!html.includes(mouthRenderMarker))throw Error('Mouth render marker missing');
html=html.replace(mouthRenderMarker,`if(speakingAudio){const cue=speechMouthCue();simulated.setForm(visualForm,cue[0],cue[1])}else simulated.setForm(visualForm,mouth[0],rising&&running?.09:mouth[1]);`);
html=html.replace('source=null;meter=null;','source=null;meter=null;speechBuffer=null;');
html=html.replace(audioStateMarker+'\nlet speechBuffer=null,speechStartedAt=0,speechMouth=[.245,.012];',audioStateMarker+'\nlet speechBuffer=null,speechStartedAt=0,speechMouth=[.245,.012];\n'+mouthCue);
// Live input remains available while Nova is speaking.  The existing
// `suppressed` gate also contains `nativeBusy`, which is correct for ordinary
// dictation but incorrectly blocks barge-in while a live answer is playing.
const suppressedMarker="const suppressed=()=>nativeBusy||speakingAudio||!!source||!!fxSource||stage.dataset.speech==='loading'||!!input.value.trim();";
if(!html.includes(suppressedMarker))throw Error('Live suppression marker missing');
html=html.replace(suppressedMarker, suppressedMarker+"\nconst liveCaptureBlocked=()=>!!fxSource||!!input.value.trim();\nconst speechOutputActive=()=>speakingAudio||!!source||stage.dataset.speech==='loading';");
// At 16 kHz, four consecutive quiet 1024-sample frames give 256 ms
// of endpoint evidence. No additional cooldown after speech or Escape.
function interruptSpeech(s,samples){
 if(!s.echoSafe||!source||!speakingAudio||fxSource||input.value.trim())return false;
 let energy=0;
 for(const sample of samples)energy+=sample*sample;
 if(Math.sqrt(energy/samples.length)<=Math.max(.035,s.floor*5))return false;
 (s.interrupt??=[]).push(Int16Array.from(samples,v=>Math.max(-1,Math.min(1,v))*32767));
 if(s.interrupt.length<4)return true;
 narrationSpeechQueue.length=0;
 silence();resetGate(s);
 s.frames=s.interrupt;s.interrupt=[];s.voiced=4;s.turn=turnRevision;
 voiceLabel('Talk · Off');return true;
}
async function hearLive(s,pcm){
 try{return await voice('whisper',pcm)}
 catch(error){
   if(liveSession!==s||s.turn!==turnRevision||liveCaptureBlocked())return '';
   if(!/busy|temporar|EAGAIN|unavailable/i.test(String(error)))throw error;
   return voice('whisper',pcm);
 }
}
for(const [from,to] of [
 ['if(s.quiet<13)return;', 'if(s.quiet<4)return;'],
 ['s.pending=false;s.resume=performance.now()+650','s.pending=false'],
 ['s.resume=now+520;resetGate(s)','resetGate(s)'],
 [' const now=performance.now();\n if(suppressed())',' if(suppressed())'],
 ['function acceptFrame(s,samples){',interruptSpeech+'\n'+hearLive+'\nfunction acceptFrame(s,samples){'],
 ['if(suppressed()){resetGate(s)', 'if(speechOutputActive()){interruptSpeech(s,samples);return;}\n s.interrupt=[];\n if(liveCaptureBlocked()){resetGate(s)'],
 ['if(liveSession!==s||s.turn!==turnRevision||suppressed())return;', 'if(liveSession!==s||s.turn!==turnRevision||liveCaptureBlocked())return;'],
 ['s.stream=media;', 's.stream=media;s.echoSafe=media.getAudioTracks()[0]?.getSettings?.()?.echoCancellation===true;'],
 ["const heard=String(await voice('whisper',pcm)).trim();","const heard=String(await hearLive(s,pcm)).trim();"],
 [' if(now<s.resume)return;\n',''],
 [';if(liveSession)liveSession.resume=performance.now()+700',''],
]){
 if(!html.includes(from))throw Error('Live audio timing marker missing: '+from);
 html=html.replace(from,to);
}
const eventMarker='window.powersNativeEvent=(event)=>{';
if(!html.includes(eventMarker))throw Error('Approved renderer event bridge marker not found.');
const chatPasteBridge=`input.addEventListener('keydown',async event=>{if(!(event.metaKey||event.ctrlKey)||event.key.toLowerCase()!=='v'||!native?.pasteText)return;event.preventDefault();try{const text=await native.pasteText();if(typeof text!=='string'||!text)return;const start=input.selectionStart??input.value.length,end=input.selectionEnd??start,available=Math.max(0,4000-(input.value.length-(end-start))),insert=text.slice(0,available);if(!insert)return;input.setRangeText(insert,start,end,'end');input.dispatchEvent(new Event('input',{bubbles:true}));}catch(error){feedback.textContent='Could not paste from the clipboard.';}});`;
html=html.replace(eventMarker,bridge+'\n'+settingsBridgeCode+'\n'+browserWorkBridgeCode+'\n'+messageToggleCode+'\n'+chatPasteBridge+'\n'+eventMarker);
html=html.replace(eventMarker,eventMarker+"\n")
const submitMarker=' transcript.startUser(value.text);syncTranscript();';
if(!html.includes(submitMarker))throw Error('Transcript submit marker not found.');
html=html.replace(submitMarker,submitMarker+"input.value='';input.style.height='';");
const transitionSubmitMarker="form.addEventListener('submit',event=>{\n event.preventDefault();";
if(!html.includes(transitionSubmitMarker))throw Error('Approved transition submit marker not found.');
html=html.replace(transitionSubmitMarker,transitionSubmitMarker+"\n void unlockTransitionAudio();");
const busySubmitMarker=" if(nativeBusy){stopCurrent();return;}\n const value=cleanMessage(input.value);if(!value.ok){feedback.textContent=value.error;return;}";
if(!html.includes(busySubmitMarker))throw Error('Approved submit gate marker not found.');
html=html.replace(busySubmitMarker," const value=cleanMessage(input.value);if(!value.ok){feedback.textContent=value.error;return;}\n const currentTask=/^(?:please\\s+)?(?:build|create|implement|fix|repair|open|launch|visit|browse|navigate|go to)\\s+/i.test(value.text);\n if(nativeBusy){if(currentTask){transcript.startUser(value.text);syncTranscript();input.value='';input.style.height='';buttonState();nativePost('chat',{text:value.text,lane:'task'});showStatus('Task queued behind the current work.');return;}transcript.startUser(value.text);syncTranscript();input.value='';input.style.height='';buttonState();nativePost('chat',{text:value.text,lane:'conversation'});return;}");
const nativeDispatchMarker="nativeBusy=true;received='';pendingText=value.text;input.value='';input.style.height='';\n  temporary('Connecting to Powers…');buttonState();nativePost('chat',{text:value.text});";
if(!html.includes(nativeDispatchMarker))throw Error('Approved native dispatch marker not found.');
html=html.replace(nativeDispatchMarker," if(currentTask){nativeBusy=true;received='';pendingText=value.text;input.value='';input.style.height='';temporary('Connecting to Powers…');buttonState();nativePost('chat',{text:value.text,lane:'task'});}else{input.value='';input.style.height='';buttonState();nativePost('chat',{text:value.text,lane:'conversation'});}");
const eventBridgeMarker="window.powersNativeEvent=(event)=>{";
const eventBridgeIndex=html.indexOf(eventBridgeMarker);
if(eventBridgeIndex<0)throw Error('Approved renderer event bridge marker not found.');
const chatEventMarker="  case 'delta':";
const chatEventIndex=html.indexOf(chatEventMarker,eventBridgeIndex);
if(chatEventIndex<0)throw Error('Approved conversation event switch marker not found.');
html=html.slice(0,chatEventIndex)+"  case 'chat-final':if(typeof event.text==='string'){transcript.push('powers',event.text);syncTranscript();speakReply(event.text);}break;\n"+html.slice(chatEventIndex);
const buttonStateMarker="function buttonState(){send.disabled=!nativeBusy&&!input.value.trim();send.textContent=nativeBusy?'Stop':'Send';send.setAttribute('aria-label',nativeBusy?'Stop current Powers task':'Send message');}";
if(!html.includes(buttonStateMarker))throw Error('Approved button state marker not found.');
html=html.replace(buttonStateMarker,"function buttonState(){const hasDraft=!!input.value.trim();send.disabled=!nativeBusy&&!hasDraft;send.textContent=nativeBusy&&!hasDraft?'Stop':'Send';send.setAttribute('aria-label',nativeBusy&&!hasDraft?'Stop current Powers task':'Send message');}");
html=html.replace("send.addEventListener('click',event=>{if(nativeBusy){event.preventDefault();stopCurrent();}});","send.addEventListener('click',event=>{if(nativeBusy&&!input.value.trim()){event.preventDefault();stopCurrent();}});");
html=html.replace("if(event.key==='Enter'&&!event.shiftKey&&!event.isComposing){event.preventDefault();if(!nativeBusy)form.requestSubmit();}","if(event.key==='Enter'&&!event.shiftKey&&!event.isComposing){event.preventDefault();form.requestSubmit();}");
const transcriptContentMarker='const content=row.lastElementChild;if(content.textContent!==entry.text)content.textContent=entry.text;';
if(!html.includes(transcriptContentMarker))throw Error('Transcript content marker not found.');
html=html.replace(transcriptContentMarker,'const content=row.querySelector(\'p\');if(content.textContent!==entry.text)content.textContent=entry.text;');
const transitionMarker=' transition=retargetShape(transition,activeForm);';
if(!html.includes(transitionMarker))throw Error('Approved transition marker not found.');
html=html.replace(transitionMarker," const transitionFrom=transition.to;transition=retargetShape(transition,activeForm);if(transitionFrom!==activeForm)playTransitionSound(activeForm===6||transitionFrom===6?'dissolve':'transform');");
html=html.replace(" if(!event||typeof event.type!=='string')return;\n bodyActivity.on(event,performance.now());", " if(!event||typeof event.type!=='string')return;\n if(event.type==='narration'||event.type==='narration-update'){showNarration(event);return;}\n bodyActivity.on(event,performance.now());");
const browserFrameMarker="$('live-browser').src=event.data;$('live-browser').hidden=false;";
const browserCloseMarker="$('live-browser').hidden=true;$('live-browser').removeAttribute('src');stage.classList.toggle('browser-live',false);";
if(!html.includes(browserFrameMarker)||!html.includes(browserCloseMarker))throw Error('Approved browser frame markers missing.');
html=html.replace(browserFrameMarker,browserFrameMarker+'window.__novaBrowserWork?.frame(event);');
html=html.replace(browserCloseMarker,"window.__novaBrowserWork?.close();"+browserCloseMarker);
const scriptMatch=html.match(/<script>([\s\S]*)<\/script>/);if(!scriptMatch)throw Error('Approved renderer inline script not found.');
const hash=createHash('sha256').update(scriptMatch[1]).digest('base64');html=html.replace(/script-src 'sha256-[^']+'/,`script-src 'sha256-${hash}'`);
const slashStyleHash=createHash('sha256').update(slashPickerCss).digest('base64');
const settingsStyleHash=createHash('sha256').update(settingsCss).digest('base64');
const browserControlStyleHash=createHash('sha256').update(browserControlCss).digest('base64');
if(!/style-src[^;]*'sha256-[^']+'/.test(html))throw Error('Approved renderer style policy not found.');
html=html.replace(/style-src 'sha256-[^']+'/,match=>`${match} 'sha256-${slashStyleHash}' 'sha256-${settingsStyleHash}' 'sha256-${browserControlStyleHash}'`);
html = refreshInlineScriptCsp(html);
await writeFile(outputPath,html);console.log(`Built ${outputPath} from approved renderer ${approved.digest} with ${marker} and a matching inline script CSP.`);
