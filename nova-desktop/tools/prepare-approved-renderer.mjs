import { mkdir, writeFile, stat } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { verifyRenderer } from './build-contract.mjs';

try {
  if(process.argv.length!==3)throw Error('Usage: npm run prepare:approved-renderer -- "/path/to/approved.app or index.html"');
  let input=resolve(process.argv[2]);
  if((await stat(input)).isDirectory())input=join(input,'Contents/Resources/app/build/web/index.html');
  const approved=await verifyRenderer(input);
  const destination=resolve('build/approved/index.html');
  await mkdir(resolve('build/approved'),{recursive:true});
  await writeFile(destination,approved.data,{flag:'wx'}).catch(async e=>{
    if(e.code!=='EEXIST')throw e;
    await verifyRenderer(destination);
  });
  console.log('Approved renderer verified and staged:',destination,approved.digest);
} catch(e) { console.error(e.message); process.exitCode=1; }
