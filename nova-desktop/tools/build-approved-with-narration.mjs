import { readFile, writeFile, stat } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { resolve } from 'node:path';
import { verifyRenderer } from './build-contract.mjs';

const approvedPath = resolve('build/approved/index.html');
const fallbackPath = resolve('build/web/index.html');
let sourcePath = approvedPath;
try { await stat(sourcePath); } catch { sourcePath = fallbackPath; }
const outputPath = resolve('build/web/index.html');
const approved = await verifyRenderer(sourcePath);
let html = await readFile(sourcePath, 'utf8');
const marker = 'NOVA_LIVE_NARRATION_ENGINE_V1';
const bridge = String.raw`
// ${marker}: behavior bridge only. The approved 3D renderer and layout remain unchanged.
const narrationSpeechQueue=[];let narrationSpeechDraining=false;
function narrationPlainText(value){return String(value??'').normalize('NFKC').replace(/\`\`\`[\s\S]*?\`\`\`/g,' ').replace(/\`([^\`]*)\`/g,'$1').replace(/https?:\/\/\S+/gi,' web link ').replace(/[\u0000-\u001f\u007f]/g,' ').replace(/[^\p{L}\p{N}\s.,!?']/gu,' ').replace(/\s+/g,' ').trim().slice(0,900)}
async function drainNarrationSpeech(){if(narrationSpeechDraining)return;narrationSpeechDraining=true;try{while(narrationSpeechQueue.length&&!muted){await speakReply(narrationSpeechQueue.shift())}}finally{narrationSpeechDraining=false}}
function speakNarration(text){const clean=narrationPlainText(text);if(clean&&!muted){narrationSpeechQueue.push(clean);void drainNarrationSpeech()}}
function showNarration(event){
 const status=narrationPlainText(event.status||'running');const doing=narrationPlainText(event.doing);const why=narrationPlainText(event.why);const using=narrationPlainText(event.using);const progress=narrationPlainText(event.progress);const result=narrationPlainText(event.result);const error=narrationPlainText(event.error);const next=narrationPlainText(event.next);
 const visible=[];if(doing)visible.push('Now '+doing);if(why)visible.push('Why '+why);if(using)visible.push('Using '+using);if(progress)visible.push('Progress '+progress);if(result)visible.push('Result '+result);if(error)visible.push('Error '+error);if(next)visible.push('Next '+next);if(visible.length)showStatus(visible.join('. ')+'.');
 const spoken=[];if(status==='failed')spoken.push('This step failed');else if(status==='blocked')spoken.push('This step is blocked');else if(status==='cancelled')spoken.push('This step was cancelled');else if(status==='completed')spoken.push('This step completed');if(doing)spoken.push('I am '+doing);if(why)spoken.push('because '+why);if(using)spoken.push('I am using '+using);if(progress)spoken.push('Progress is '+progress);if(result)spoken.push('The result is '+result);if(error)spoken.push('The error is '+error);if(next)spoken.push('Next I will '+next);if(!spoken.length)spoken.push(narrationPlainText(event.speak)||'Starting the next step');speakNarration(spoken.join('. ')+'.');
}
`;
const eventMarker='window.powersNativeEvent=(event)=>{';
if(!html.includes(eventMarker))throw Error('Approved renderer event bridge marker not found.');
html=html.replace(eventMarker,bridge+'\n'+eventMarker);
html=html.replace(" if(!event||typeof event.type!=='string')return;\n bodyActivity.on(event,performance.now());", " if(!event||typeof event.type!=='string')return;\n if(event.type==='narration'||event.type==='narration-update'){showNarration(event);return;}\n bodyActivity.on(event,performance.now());");
const scriptMatch=html.match(/<script>([\s\S]*)<\/script>/);if(!scriptMatch)throw Error('Approved renderer inline script not found.');
const hash=createHash('sha256').update(scriptMatch[1]).digest('base64');html=html.replace(/script-src 'sha256-[^']+'/,`script-src 'sha256-${hash}'`);
await writeFile(outputPath,html);console.log(`Built ${outputPath} from approved renderer ${approved.digest} with ${marker}.`);
