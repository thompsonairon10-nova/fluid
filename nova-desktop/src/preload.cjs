const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('powersElectron',{
 catalog:v=>ipcRenderer.invoke('powers:catalog',v),
 settings:()=>ipcRenderer.invoke('powers:settings'),
 saveProviderKey:(provider,key)=>ipcRenderer.invoke('powers:settings-provider-key',provider,key),
 setApprovalRequired:required=>ipcRenderer.invoke('powers:settings-approval',required),
 slashCatalog:()=>ipcRenderer.invoke('powers:slash-catalog'),
 openExternal:url=>ipcRenderer.invoke('powers:open-external',url),
 copyText:text=>ipcRenderer.invoke('powers:copy-text',text),
 pasteText:()=>ipcRenderer.invoke('powers:paste-text'),
 browserControl:(action,payload)=>ipcRenderer.invoke('powers:browser-control',action,payload),
 voice:(k,arg)=>ipcRenderer.invoke('powers:voice',k,arg),
 postMessage(event){
  if(!event||!['status','chat','cancel'].includes(event.type))return;
  if(event.type==='chat'&&(typeof event.text!=='string'||event.text.length>4000))return;
  ipcRenderer.send('powers:request',event.type,event.type==='chat'?event.text:'',event.lane||'task');
 },
 subscribe(callback){
  if(typeof callback!=='function')return;
  ipcRenderer.on('powers:event',(_event,value)=>callback(value));
 }
});
