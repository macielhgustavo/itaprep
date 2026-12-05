import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { test } from 'node:test';
import { contentApi, PART_BYTES, QUOTA_BYTES } from '../content-online/controller.mjs';
import { buildWeeklyPlan } from '../planner.mjs';
import { emptyStudy } from '../study.mjs';

const origin='https://bbf.test';
const secret='fictional-private-access-key-only-for-tests';
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const OPTIONS={name:'Aula 66 - Full EsPCEx - Trigonometria.mp4',title:'Aula 66 · Trigonometria',permission:'proprio',mime:'video/mp4',duration:1};
function mp4(){
  return execFileSync('ffmpeg',['-nostdin','-v','error','-f','lavfi','-i','color=c=black:s=64x64:r=8:d=1','-c:v','libx264',
    '-pix_fmt','yuv420p','-movflags','empty_moov+frag_keyframe','-f','mp4','pipe:1']);
}

function memoryStore(){
  let records=[],etag=0;
  const parts=new Map(), objects=new Map();
  return {
    load:()=>({records:structuredClone(records),etag}),
    save(rows,expected){
      if(etag!==expected)return false;
      records=structuredClone(rows);etag++;
      return true;
    },
    initiate:row=>({key:row.path,uploadId:row.id}),
    grant:()=>'fictional-scoped-grant',
    accept(id,n,bytes){
      const tag=sha(bytes);
      parts.set(id+':'+n,{bytes,tag});
      return tag;
    },
    complete(row){
      objects.set(row.id,Buffer.concat(row.parts.map(({partNumber,etag})=>{
        const part=parts.get(row.id+':'+partNumber);
        assert.equal(part.tag,etag);
        return part.bytes;
      })));
    },
    read:(row,range)=>{
      const content=objects.get(row.id);
      if(!content)return null;
      const slice=range?content.subarray(range.start,range.end+1):content;
      const response=new Response(slice,{headers:{'Content-Length':String(slice.length),
        ...(range?{'Content-Range':'bytes '+range.start+'-'+range.end+'/'+content.length}:{})}});
      return {stream:response.body,headers:response.headers};
    },
  };
}

function call(api,action,{body,cookie,host=origin,id,range,method}={}){
  return api(new Request(origin+'/api/content?action='+action+(id?'&id='+id:''),{
    method:method??(body?'POST':'GET'),
    headers:{...(cookie?{cookie}:{}),...(range?{range}:{}),
      ...(body?{origin:host,'Content-Type':'application/json'}:{})},
    body:body&&JSON.stringify(body),
  }));
}

async function authorized(api){
  const response=await call(api,'login',{body:{key:secret}});
  assert.equal(response.status,200);
  const cookie=response.headers.get('set-cookie');
  assert.match(cookie,/__Host-bbf-content=.*; Secure; HttpOnly; SameSite=Strict; Path=\//);
  return cookie.split(';')[0];
}

async function begin(api,cookie,bytes,metadata={}){
  const response=await call(api,'begin',{cookie,body:{...OPTIONS,...metadata,size:bytes.length,sha256:sha(bytes)}});
  assert.equal(response.status,200);
  return response.json();
}

async function checkPart(api,store,cookie,id,partNumber,bytes){
  const etag=store.accept(id,partNumber,bytes);
  const response=await call(api,'part',{cookie,body:{id,partNumber,etag}});
  assert.equal(response.status,200);
  return (await response.json()).record;
}

test('the online library keeps queue, catalog and media private and does not accept other origins',async()=>{
  let now=1_800_000_000_000;
  const api=contentApi({store:memoryStore(),secret,clock:()=>now});
  for(const action of ['queue','catalog','media']) assert.equal((await call(api,action)).status,401);
  assert.equal((await call(api,'login',{body:{key:secret},host:'https://other.test'})).status,403);
  assert.equal((await call(api,'login',{body:{key:'invalid'}})).status,403);
  const cookie=await authorized(api);
  assert.equal((await call(api,'catalog',{cookie})).status,200);
  assert.equal((await call(api,'media',{cookie,id:'missing'})).status,404);
  assert.equal((await call(api,'catalog',{cookie:cookie+'x'})).status,401);
  now+=13*60*60*1000;
  assert.equal((await call(api,'catalog',{cookie})).status,401);
  const inactive=contentApi({});
  assert.deepEqual(await (await call(inactive,'status')).json(),{available:false,active:false});
  assert.equal((await call(inactive,'catalog')).status,503);
});

test('the same video resumes across instances and reaches the private catalog and planner',async()=>{
  const video=mp4();
  const filler=Buffer.alloc(PART_BYTES+12);
  filler.writeUInt32BE(filler.length,0);
  filler.write('free',4);
  const bytes=Buffer.concat([video,filler]);
  const store=memoryStore();
  const api=contentApi({store,secret});
  const cookie=await authorized(api);
  const {record}=await begin(api,cookie,bytes);
  assert.equal(record.node,'mat.geo.trigonometria');
  const grant=await (await call(api,'grant',{cookie,body:{id:record.id}})).json();
  assert.equal(grant.uploadId,record.id);
  assert.equal((await call(api,'finish',{cookie,body:{id:record.id}})).status,409);
  assert.deepEqual((await checkPart(api,store,cookie,record.id,1,bytes.subarray(0,PART_BYTES))).parts,[1]);
  const resumed=contentApi({store,secret});
  assert.deepEqual((await begin(resumed,cookie,bytes)).record.parts,[1]);
  await checkPart(resumed,store,cookie,record.id,2,bytes.subarray(PART_BYTES));
  const finish=await (await call(resumed,'finish',{cookie,body:{id:record.id}})).json();
  assert.equal(finish.record.status,'ready');
  assert.equal((await begin(resumed,cookie,bytes,{name:'Cópia renomeada.mp4'})).duplicate,true);
  const {groups}=await (await call(resumed,'catalog',{cookie})).json();
  const lesson=groups[0].items[0];
  assert.equal(lesson.curriculumNode,'mat.geo.trigonometria');
  assert.match(lesson.key,/^privado-online:/);
  const media=await call(resumed,'media',{cookie,id:record.id,range:'bytes=0-31'});
  assert.equal(media.status,206);
  assert.equal(media.headers.get('content-range'),'bytes 0-31/'+bytes.length);
  assert.deepEqual(Buffer.from(await media.arrayBuffer()),bytes.subarray(0,32));
  assert.equal((await call(resumed,'media',{cookie,id:record.id,range:'bytes=9999999999-'})).status,416);
  let n=0;
  const plan=buildWeeklyPlan({study:{...emptyStudy(),privateCourse:groups[0].id,
    preferences:{weekly:120,minutes:[120,0,0,0,0,0,0],goal:'EsPCEx'}},progress:{},groups,questions:[],
    week:'2026-12-07',date:'2026-12-07',id:()=>String(++n)});
  assert.ok(plan.blocks.some(block=>block.lesson===lesson.key));
});

test('unclassified PDFs require review before publication and attach as protected material',async()=>{
  const store=memoryStore(), api=contentApi({store,secret});
  const cookie=await authorized(api);
  const upload=async(bytes,meta)=>{
    const {record}=await begin(api,cookie,bytes,meta);
    await checkPart(api,store,cookie,record.id,1,bytes);
    return (await (await call(api,'finish',{cookie,body:{id:record.id}})).json()).record;
  };
  await upload(mp4(),{course:'Teste privado'});
  const pdf=await upload(Buffer.from('%PDF-1.7\nfixture'),{name:'Material A.pdf',title:'Material A',course:'Teste privado',mime:'application/pdf',duration:null});
  assert.equal(pdf.status,'review');
  assert.equal((await call(api,'media',{cookie,id:pdf.id})).status,404);
  const classification=await call(api,'classify',{cookie,body:{id:pdf.id,node:'mat.geo.trigonometria'}});
  assert.equal((await classification.json()).record.status,'ready');
  const library=await (await call(api,'catalog',{cookie})).json();
  assert.equal(library.groups[0].items[0].materials[0].title,'Material A');
  const response=await call(api,'media',{cookie,id:pdf.id});
  assert.equal(response.headers.get('content-type'),'application/pdf');
  assert.match(response.headers.get('content-disposition'),/^attachment/);
  const hidden=await call(api,'unpublish',{cookie,body:{id:pdf.id}});
  assert.equal((await hidden.json()).record.status,'review');
  assert.equal((await call(api,'media',{cookie,id:pdf.id})).status,404);
});

test('rejects unconfirmed permission, oversized reservations and corrupted videos',async()=>{
  const store=memoryStore(), api=contentApi({store,secret});
  const cookie=await authorized(api);
  const input={...OPTIONS,sha256:'a'.repeat(64),size:QUOTA_BYTES+1};
  assert.equal((await call(api,'begin',{cookie,body:input})).status,413);
  assert.equal((await call(api,'begin',{cookie,body:{...input,permission:null}})).status,400);
  const data=mp4();
  const {record}=await begin(api,cookie,data);
  const invalid=Buffer.from(data);
  invalid[50]^=1;
  await checkPart(api,store,cookie,record.id,1,invalid);
  const finish=await (await call(api,'finish',{cookie,body:{id:record.id}})).json();
  assert.equal(finish.record.status,'failed');
  assert.equal((await call(api,'media',{cookie,id:record.id})).status,404);
  assert.deepEqual((await (await call(api,'catalog',{cookie})).json()).groups,[]);
});
