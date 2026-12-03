import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve, join } from 'node:path';

const destination=process.argv[2];
if(!destination) throw Error('Informe uma pasta nova para o pacote Vercel.');
const output=resolve(destination);
const root=new URL('../',import.meta.url);
const source=await readFile(new URL('sw.js',root),'utf8');
const online=['/index.html','/vercel.json','/sw.js','/assets/OFL-Geist.txt','/intelligence/memory/vendor/TS-FSRS-LICENSE.txt'];
const required=['matematica','fisica','quimica','bonus'].map(part=>'/acervo/'+part+'.json');
const fromWorker=[...source.matchAll(/^  '(\/[^']+)',$/gm)].map(([,path])=>path);
const paths=[...new Set([...fromWorker,...online])].sort();
const sha=(algorithm,data)=>createHash(algorithm).update(data).digest('hex');

const snapshots=await Promise.all(paths.map(async path=>{
  if(!/^\/(?:[\w.-]+\/)*[\w.-]+$/.test(path)||path.split('/').some(part=>part==='..'||part==='.')) throw Error('Caminho inválido: '+path);
  const data=await readFile(new URL(path.slice(1),root));
  if(!data.length) throw Error('Arquivo vazio: '+path);
  if(required.includes(path)) {
    const value=JSON.parse(data);
    if(!Array.isArray(value.modules)||!value.modules.length) throw Error('Fragmento do acervo inválido: '+path);
  }
  return {file:'restauracao'+path,data};
}));
if(required.some(path=>!paths.includes(path))) throw Error('O pacote precisa dos quatro fragmentos do acervo autorizado.');
await mkdir(output);
const fileManifest={};
for(const {file,data} of snapshots) {
  const target=join(output,file);
  await mkdir(dirname(target),{recursive:true});
  await writeFile(target,data);
  fileManifest[file]={bytes:data.length,sha1:sha('sha1',data),sha256:sha('sha256',data)};
}
await writeFile(join(output,'manifest.json'),JSON.stringify(fileManifest,null,2)+'\n');
await writeFile(join(output,'vercel-files.json'),JSON.stringify(snapshots.map(({file,data})=>({file,encoding:'base64',data:data.toString('base64')}))));
console.log(snapshots.length+' arquivos verificados. A pasta contém o acervo autorizado.');
