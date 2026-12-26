/** Session-local, bounded transcript. A Powers reply is created only from
 * an actual native response event; user input never fabricates a reply. */
export class Transcript {
 constructor(limit=60){this.limit=limit;this.items=[];this.sequence=0;this.reply=null;}
 push(role,text){
  if(!['user','powers','status'].includes(role))throw Error('Unknown message role');
  const entry={id:++this.sequence,role,text:String(text??'').slice(0,100000)};
  this.items.push(entry);
  if(this.items.length>this.limit)this.items.splice(0,this.items.length-this.limit);
  return entry;
 }
 startUser(text){this.reply=null;return this.push('user',text);}
 delta(text){
  if(!this.reply||!this.items.includes(this.reply))this.reply=this.push('powers','');
  this.reply.text=(this.reply.text+String(text??'')).slice(0,100000);return this.reply;
 }
 resetReply(){if(this.reply){this.items=this.items.filter(x=>x!==this.reply);this.reply=null;}}
 final(text){
  if(!this.reply||!this.items.includes(this.reply))this.reply=this.push('powers','');
  this.reply.text=String(text??'').slice(0,100000);const completed=this.reply;this.reply=null;return completed;
 }
 status(text){return this.push('status',text);}
}
