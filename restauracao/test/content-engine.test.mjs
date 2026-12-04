import assert from 'node:assert/strict';
import test from 'node:test';
import { execFile } from 'node:child_process';
import { mkdtemp, readFile, readdir, rm, symlink, writeFile, mkdir, copyFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { readSource } from '../content-engine/adapters.mjs';
import { approve, ingest, inventoryOf, loadInventory, summarize } from '../content-engine/inventory.mjs';
import { byteRange, makeServer } from '../content-engine/server.mjs';

const exec=promisify(execFile);
test('official adapters select one export, preserve title order and strip participants from inventory',async t=>{
  const root=await mkdtemp(join(tmpdir(),'bbf-source-'));
  t.after(()=>rm(root,{force:true,recursive:true}));
  await mkdir(join(root,'files'));
  await writeFile(join(root,'files','lista.pdf'),'%PDF-1.4\n');
  await writeFile(join(root,'result.json'),JSON.stringify({chats:{list:[
    {id:42,name:'Curso permitido',messages:[{id:1,type:'message',file:'files/lista.pdf',from:'participante-nunca-extraído',text:[{type:'plain',text:'Lista de Trigonometria'}]}]},
    {id:43,name:'Pessoal',messages:[{id:2,type:'message',file:'files/lista.pdf'}]},
  ]}}));
  await assert.rejects(()=>readSource(join(root,'result.json')),/canal/);
  const inventory=await inventoryOf(join(root,'result.json'),{source:'Curso permitido',channel:'42'});
  assert.equal(inventory.length,1);
  assert.equal(inventory[0].node,'mat.geo.trigonometria');
  assert.equal(inventory[0].title,'Lista de Trigonometria');
  assert.doesNotMatch(JSON.stringify(inventory),/participante/);
  await writeFile(join(root,'messages.html'),'<div class="message default" id="message101"><div class="from_name">Nome pessoal</div><a href="files/lista.pdf">Anexo</a><div class="text">Aula 03 &amp; revisão</div></div>');
  assert.equal((await readSource(join(root,'messages.html'))).rows[0].title,'Aula 03 & revisão');
});

test('pilot importer is resumable, validates bytes and leaves approval explicit',async t=>{
  const temp=await mkdtemp(join(tmpdir(),'bbf-vault-'));
  t.after(()=>rm(temp,{force:true,recursive:true}));
  const src=join(temp,'source'), store=join(temp,'store');
  await mkdir(src);
  const a=join(src,'Aula 66 - Trigonometria.mp4');
  try {
    await exec('ffmpeg',['-loglevel','error','-f','lavfi','-i','color=c=teal:s=160x120:r=10:d=2','-c:v','libx264','-movflags','+faststart',a]);
  } catch(error) {
    if(error.code==='ENOENT') return t.skip('FFmpeg is not installed.');
    throw error;
  }
  await copyFile(a,join(src,'Aula 67 - Trigonometria.mp4'));
  await writeFile(join(src,'Aula 68 - Trigonometria.mp4'),'not a video');
  await assert.rejects(()=>ingest(src,store),/permissão/);
  const batch=await ingest(src,store,{permission:'proprio',limit:10,course:'Curso de teste'});
  assert.deepEqual(batch.map(row=>row.state),['aguardando revisão','duplicado','falha']);
  assert.equal(batch[0].duration,2);
  assert.equal(batch[0].hash,batch[1].hash);
  assert.equal(summarize(await loadInventory(store)).uniqueObjects,1);
  assert.equal((await readdir(join(store,'objects'))).length,1);
  assert.equal((await ingest(src,store,{permission:'proprio'})).length,1);
  await assert.rejects(()=>approve(store,batch[0].id,{node:'bad'}),/explicitamente/);
  await approve(store,batch[0].id,{node:'mat.geo.trigonometria'});
  const {server,code}=await makeServer(store);
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  t.after(()=>new Promise(resolve=>server.close(resolve)));
  const base='http://127.0.0.1:'+server.address().port;
  const route='/__bbf/media/'+batch[0].id;
  assert.equal((await fetch(base+route)).status,401);
  assert.equal((await fetch(base+'/__bbf/catalog')).status,401);
  assert.equal((await fetch(base+'/__bbf/login',{method:'POST',body:new URLSearchParams({codigo:code})})).status,403);
  const login=await fetch(base+'/__bbf/login',{method:'POST',redirect:'manual',headers:{origin:base},body:new URLSearchParams({codigo:code})});
  assert.equal(login.status,303);
  const cookie=login.headers.get('set-cookie').split(';')[0];
  const headers={cookie};
  const catalog=await (await fetch(base+'/__bbf/catalog',{headers})).json();
  assert.equal(catalog.clips,1);
  assert.equal(catalog.groups[0].items[0].durationSeconds,2);
  const part=await fetch(base+route,{headers:{...headers,range:'bytes=0-15'}});
  assert.equal(part.status,206);
  assert.equal(part.headers.get('content-range'),'bytes 0-15/'+(await readFile(a)).length);
  assert.equal((await part.arrayBuffer()).byteLength,16);
  assert.equal((await fetch(base+route,{headers:{...headers,range:'bytes=99999999-'}})).status,416);
  assert.equal((await fetch(base+'/__bbf/media/'+batch[1].id,{headers})).status,404);
  assert.equal((await fetch(base+'/content-engine/inventory.mjs',{headers})).status,404);
});

test('external symlinks and missing paths are excluded without leaking other files',async t=>{
  const temp=await mkdtemp(join(tmpdir(),'bbf-confinement-'));
  t.after(()=>rm(temp,{force:true,recursive:true}));
  const src=join(temp,'src');
  await mkdir(src);
  await writeFile(join(temp,'other.pdf'),'%PDF-1.4\n');
  await symlink('../other.pdf',join(src,'external.pdf'));
  await writeFile(join(src,'result.json'),JSON.stringify({name:'Externo',messages:[
    {type:'message',id:1,file:'external.pdf'},{type:'message',id:2,file:'../other.pdf'},
  ]}));
  const rows=await inventoryOf(join(src,'result.json'));
  assert.deepEqual(rows.map(row=>row.state),['aguardando arquivo','aguardando arquivo']);
});

test('HTTP Range supports bounded, open and suffix byte ranges',()=>{
  assert.deepEqual(byteRange('bytes=5-',20),{start:5,end:19});
  assert.deepEqual(byteRange('bytes=-4',20),{start:16,end:19});
  assert.equal(byteRange('bytes=18-3',20),false);
  assert.equal(byteRange('bytes=0-1,4-5',20),false);
});
