// Build a single offline document so WKWebView needs no module fetches or server.
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {resolve} from 'node:path';
import {build} from 'esbuild';
import {fileURLToPath} from 'node:url';
const root=new URL('./',import.meta.url);
const read=name=>readFile(new URL('Resources/'+name,root),'utf8');
const sources=['core.js','dock.js','overlay.js','launch.js','activity.js','speech.js','chat.js','orbit.js','transcript.js','terminal.js','shapes.js','shader.js','home.js','voice-ui.js'];
const modules=[];
for(const name of sources){
 const original=await read(name);
 const classic=original.replace(/^import [^\n]+;\s*$/gm,'').replace(/^export (?=(?:const|let|function|class)\b)/gm,'');
 if(/^\s*(?:import|export)\b/m.test(classic))throw Error('Unexpected module syntax in '+name);
 if(/<\/script/i.test(classic))throw Error('Inline script terminator in '+name);
 modules.push('// '+name+'\n'+classic.trim());
}
const surface=await build({entryPoints:[fileURLToPath(new URL('Resources/simulation/dots.mjs',root))],bundle:true,format:'iife',globalName:'PowersWater',minify:true,write:false,legalComments:'inline'});
const meshScript=surface.outputFiles[0].text.replace(/[ \t]+$/gm,'');
if(/<\/script/i.test(meshScript))throw Error('Unsafe inline mesh bundle.');
const script=meshScript+'\n'+'(function(){\n"use strict";\n'+modules.join('\n\n')+'\n})();';
const css=await read('home.css');
if(/<\/style/i.test(css))throw Error('Inline style terminator.');
const hash=s=>createHash('sha256').update(s).digest('base64');
const policy="default-src 'none'; script-src 'sha256-"+hash(script)+"'; style-src 'sha256-"+hash(css)+"'; connect-src 'none'; img-src data:; base-uri 'none'; form-action 'none'; object-src 'none'";
let html=await read('index.html');
html=html.replace('<link rel="stylesheet" href="home.css">','<meta http-equiv="Content-Security-Policy" content="'+policy+'">\n<style>'+css+'</style>');
html=html.replace('<script type="module" src="home.js"></script>',()=>'<script>'+script+'</script>');
if(html.includes('src="home.js"')||html.includes('href="home.css"'))throw Error('Bundle replacement failed.');
const directory=resolve(process.argv[2]??'build/web');await mkdir(directory,{recursive:true});await writeFile(resolve(directory,'index.html'),html);
console.log('Offline document built: '+resolve(directory,'index.html'));
