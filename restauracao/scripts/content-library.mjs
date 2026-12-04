import { parseArgs } from 'node:util';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { approve, ingest, inventoryOf, loadInventory, summarize } from '../content-engine/inventory.mjs';
import { makeServer } from '../content-engine/server.mjs';

const flags=Object.fromEntries(['input','store','source','channel','permission','course','teacher','module','node','id','lesson','limit','kind','port'].map(name=>[name,{type:'string'}]));
const {values:options,positionals:[command]}=parseArgs({options:flags,allowPositionals:true});
const store=resolve(options.store??join(homedir(),'.bbf-private-library'));
const out=data=>console.log(JSON.stringify(data,null,2));
try {
  if(command==='inspect'&&options.input) out(await inventoryOf(options.input,options));
  else if(command==='import'&&options.input) {
    const kinds=options.kind?[options.kind]:['video'];
    if(kinds.some(value=>!['video','pdf'].includes(value))) throw Error('Tipo de lote inválido. Use video ou pdf.');
    const controller=new AbortController();
    process.once('SIGINT',()=>controller.abort());
    out(await ingest(options.input,store,{...options,limit:Number(options.limit??10),kinds,signal:controller.signal}));
    if(controller.signal.aborted) console.error('Lote pausado após o último arquivo em processamento. Repita o comando para retomar.');
  } else if(command==='approve') out(await approve(store,options.id,{...options,lessonRefs:options.lesson?.split(',')??[]}));
  else if(command==='list') out(await loadInventory(store));
  else if(command==='status') out(summarize(await loadInventory(store)));
  else if(command==='serve') {
    const port=Number(options.port??4177);
    if(!Number.isInteger(port)||port<1024||port>65535) throw Error('Informe uma porta entre 1024 e 65535.');
    const {server,code}=await makeServer(store);
    server.on('error',error=>{console.error('O servidor local não iniciou: '+error.message);process.exitCode=1;});
    server.listen(port,'127.0.0.1',()=>console.log('Abra http://127.0.0.1:'+port+'/ no navegador deste computador.\nCódigo desta execução: '+code));
  } else throw Error('Comandos: inspect --input, import --input --permission, approve --id --node, list, status ou serve.');
} catch(error) { console.error(error.message); process.exitCode=1; }
