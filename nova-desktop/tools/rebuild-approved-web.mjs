import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { verifyRenderer } from './build-contract.mjs';
const temp=await mkdtemp(join(tmpdir(),'nova-ui-parity-'));
try{
 const result=spawnSync(process.execPath,['build-web.mjs',temp],{stdio:'inherit'});
 if(result.error||result.status!==0)throw Error('Renderer source build failed.');
 await verifyRenderer(join(temp,'index.html'));
 console.log('Source-generated renderer has exact approved checksum. Original was not overwritten.');
}catch(e){console.error(e.message);process.exitCode=1;}
finally{await rm(temp,{recursive:true,force:true});}
