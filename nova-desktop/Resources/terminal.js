/** Bounded, session-local terminal mirror. Only actual scoped native events
 * may populate it. No terminal commands are executed by this view. */
export class TerminalMirror {
 constructor({limit=240,chars=48000}={}){this.limit=limit;this.chars=chars;this.rows=[];this.state='idle';this.count=0;this.streamed=false;this.workPending=0;}
 append(kind,text){
  const value=String(text??'').replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g,'').slice(0,4000);
  if(!value)return;this.rows.push({kind,text:value});this.count+=value.length;
  while(this.rows.length>this.limit||this.count>this.chars){this.count-=this.rows.shift().text.length;}
 }
 start(command,tool){
  this.state='requested';this.streamed=false;this.append('command',command?'$ '+command:'› '+tool);
 }
 began(){if(this.state==='requested')this.state='running';}
 output(channel,text){
  if(this.state==='idle')return;
  this.began();
  this.streamed=true;this.append(channel==='stderr'?'stderr':'stdout',text);
 }
 result(ok,summary,status,exitCode){
  if(this.state==='idle')return;
  if(!this.streamed&&summary)this.append('summary',summary);
  const label=status|| (ok===true?'Complete':ok===false?'Tool reported failure':'Result received');
  this.append('result',label+(Number.isInteger(exitCode)?' · exit '+exitCode:''));
  this.state='idle';
 }
 workStart(tool,detail){this.workPending++;this.append('work','› '+tool+(detail?'  '+detail:''));}
 workResult(tool,ok,status){if(this.workPending>0)this.workPending--;this.append('result',tool+' · '+(status||(ok===true?'reported complete':ok===false?'reported failure':'result received')));}
 clear(){this.rows=[];this.count=0;this.state='idle';this.streamed=false;this.workPending=0;}
 get displayState(){return this.state==='idle'&&this.workPending>0?'requested':this.state;}
 end(reason){
  if(this.state!=='idle'||this.workPending>0){this.append('result',reason);this.state='idle';this.workPending=0;}
 }
}
