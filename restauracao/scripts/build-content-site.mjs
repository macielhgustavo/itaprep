import { copyFile, mkdir, readFile, rm } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const base=fileURLToPath(new URL('../',import.meta.url));
const destination=resolve(base,'public');
const worker=await readFile(resolve(base,'sw.js'),'utf8');
const assets=[...worker.matchAll(/^  '\/([^']+)',$/gm)].map(([,path])=>path);
const files=[...new Set([...assets,'index.html','sw.js','content-admin.html','content-admin.css','questoes.modelo.json',
  'assets/OFL-Geist.txt','intelligence/memory/vendor/TS-FSRS-LICENSE.txt'])];
const required=['matematica','fisica','quimica','bonus'].map(part=>'acervo/'+part+'.json');
for(const source of required){
  const data=JSON.parse(await readFile(resolve(base,source),'utf8'));
  if(!Array.isArray(data.modules)||!data.modules.length) throw Error('Fragmento autorizado ausente ou inválido: '+source);
}
await rm(destination,{force:true,recursive:true});
await Promise.all(files.map(async file=>{
  if(file.split('/').some(segment=>!segment||segment==='.'||segment==='..')) throw Error('Caminho estático inválido.');
  const output=resolve(destination,file);
  await mkdir(dirname(output),{recursive:true});
  await copyFile(resolve(base,file),output);
}));
await build({absWorkingDir:base,entryPoints:['content-online/admin.mjs'],outfile:resolve(destination,'content-admin.js'),
  bundle:true,format:'esm',platform:'browser',minify:true,legalComments:'eof'});
console.log(files.length+' arquivos estáticos e o painel de importação foram compilados.');
