import { createHash } from 'node:crypto';
import { byteRange } from '../content-engine/server.mjs';
import { allowedTopic, buildCatalog, describe, formats, permissions, topics } from './catalog.mjs';
import { makeSession } from './session.mjs';

const MiB=1024*1024;
export const PART_BYTES=8*MiB;
export const QUOTA_BYTES=750*MiB;
const HEX=/^[a-f0-9]{64}$/;
const safeHeaders={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Cross-Origin-Resource-Policy':'same-origin'};
const json=(body,status=200,extra={})=>Response.json(body,{status,headers:{...safeHeaders,...extra}});
const reject=(status,error,extra)=>json({error},status,extra);
class Invalid extends Error { constructor(status,message){super(message);this.status=status;} }
const fail=(status,message)=>{throw new Invalid(status,message);};
const mimeAllowed=mime=>Object.hasOwn(formats,mime);
const publicRow=({path,upload,parts,...row})=>({...row,parts:parts?.map(part=>part.partNumber)??[]});
const isVideo=row=>row.mime.startsWith('video/');
const stateName=row=>row.node?'ready':'review';

async function readSmallJson(request){
  if(!request.headers.get('content-type')?.startsWith('application/json')) fail(415,'Envie dados em JSON.');
  if(Number(request.headers.get('content-length'))>24_576) fail(413,'Metadados excedem o limite.');
  const content=await request.text();
  if(content.length>24_576) fail(413,'Metadados excedem o limite.');
  try{
    const data=JSON.parse(content);
    if(!data||typeof data!=='object'||Array.isArray(data)) throw new Error();
    return data;
  }catch{fail(400,'Metadados inválidos.');}
}

async function update(store,edit){
  for(let attempt=0;attempt<6;attempt++){
    const {records,etag}=await store.load();
    const change=edit(records);
    if(!change.write||await store.save(records,etag)) return change.value;
  }
  fail(409,'A fila está sendo atualizada. Tente novamente.');
}

function identify(records,id){
  const row=HEX.test(id??'')&&records.find(entry=>entry.id===id);
  if(!row) fail(404,'Material não encontrado.');
  return row;
}

function validateFile(input){
  if(!HEX.test(input.sha256??'')||!mimeAllowed(input.mime)||!permissions.has(input.permission))
    fail(400,'Confirme a permissão e selecione um vídeo MP4, WebM ou PDF.');
  if(!Number.isSafeInteger(input.size)||input.size<1||input.size>QUOTA_BYTES)
    fail(413,'Arquivo maior que a cota desta biblioteca.');
  if(!describe(input).title||input.node&&!allowedTopic(input.node)) fail(400,'Confira o título e o vínculo curricular.');
  if(input.mime.startsWith('video/')&&(!Number.isFinite(input.duration)||input.duration<=0||input.duration>86_400))
    fail(400,'O navegador não identificou uma duração de vídeo válida.');
}

async function reserve(store,input,clock){
  validateFile(input);
  const id=input.sha256;
  const result=await update(store,records=>{
    let row=records.find(entry=>entry.id===id);
    if(row&&row.size!==input.size) fail(409,'O arquivo não corresponde ao material registrado.');
    if(row?.upload||row&&['ready','review','failed'].includes(row.status)) return {value:{row,duplicate:row.status!=='uploading'}};
    const now=clock();
    if(row&&row.startedAt+120_000>now) fail(409,'A transferência está sendo preparada. Tente novamente em instantes.');
    if(!row){
      if(records.length>=100||records.reduce((total,item)=>total+item.size,0)+input.size>QUOTA_BYTES)
        fail(413,'A cota privada de importação foi atingida.');
      row={...describe(input),id,size:input.size,mime:input.mime,permission:input.permission,
        path:'content-engine-v2/files/'+id+'.'+formats[input.mime],duration:input.mime.startsWith('video/')?input.duration:null,
        status:'uploading',parts:[],createdAt:new Date(now).toISOString()};
      records.unshift(row);
    }
    row.startedAt=now;
    return {write:true,value:{row,startedAt:now}};
  });
  if(result.startedAt===undefined) return result;
  let upload;
  try {upload=await store.initiate(result.row);}
  catch(error){
    await update(store,records=>{
      const row=identify(records,id);
      if(row.startedAt===result.startedAt) row.startedAt=0;
      return {write:true};
    });
    throw error;
  }
  return update(store,records=>{
    const row=identify(records,id);
    if(row.startedAt!==result.startedAt) fail(409,'A transferência foi reiniciada em outra janela.');
    row.upload=upload;
    delete row.startedAt;
    return {write:true,value:{row,duplicate:false}};
  });
}

async function verify(store,row){
  const result=await store.read(row);
  if(!result) fail(409,'O arquivo ainda não está disponível para verificação.');
  const hash=createHash('sha256');
  let bytes=0, signature=Buffer.alloc(0);
  for await(const block of result.stream){
    if(signature.length<12) signature=Buffer.concat([signature,Buffer.from(block.subarray(0,12-signature.length))]);
    bytes+=block.byteLength;
    if(bytes>row.size) return false;
    hash.update(block);
  }
  const header=row.mime==='video/mp4'?signature.subarray(4,8).equals(Buffer.from('ftyp')):
    row.mime==='video/webm'?signature.subarray(0,4).equals(Buffer.from([0x1a,0x45,0xdf,0xa3])):
    signature.subarray(0,5).equals(Buffer.from('%PDF-'));
  return bytes===row.size&&hash.digest('hex')===row.id&&header;
}

async function finish(store,id){
  const current=await update(store,records=>{
    const row=identify(records,id);
    if(row.status!=='uploading') return {value:row};
    const parts=Math.ceil(row.size/PART_BYTES);
    if(!row.upload||row.parts.length!==parts) fail(409,'Ainda há partes para enviar.');
    row.parts.sort((a,b)=>a.partNumber-b.partNumber);
    row.status='verifying';
    return {write:true,value:row};
  });
  if(current.status!=='verifying') return current;
  await store.complete(current);
  const valid=await verify(store,current);
  return update(store,records=>{
    const row=identify(records,id);
    if(row.status==='verifying'){
      row.status=valid?stateName(row):'failed';
      if(!valid) row.error='O tamanho, a assinatura ou o SHA-256 do arquivo divergiu.';
      delete row.parts;
      delete row.upload;
      return {write:true,value:row};
    }
    return {value:row};
  });
}

async function streamMedia(store,row,request){
  if(row.status!=='ready') fail(404,'Material ainda não disponível.');
  const range=isVideo(row)?byteRange(request.headers.get('range'),row.size):null;
  if(range===false) return new Response(null,{status:416,headers:{...safeHeaders,'Content-Range':'bytes */'+row.size}});
  const size=range?range.end-range.start+1:row.size;
  const contentRange=range?'bytes '+range.start+'-'+range.end+'/'+row.size:null;
  const headers={...safeHeaders,'Content-Type':row.mime,'Content-Length':String(size),
    ...(isVideo(row)?{'Accept-Ranges':'bytes'}:{'Content-Disposition':'attachment; filename="material.pdf"','Content-Security-Policy':"sandbox; default-src 'none'"}),
    ...(contentRange?{'Content-Range':contentRange}:{})};
  if(request.method==='HEAD') return new Response(null,{status:range?206:200,headers});
  const file=await store.read(row,range);
  if(!file) fail(404,'Arquivo indisponível.');
  if(contentRange&&file.headers.get('content-range')!==contentRange){
    if(file.headers.has('content-range')||Number(file.headers.get('content-length'))!==row.size){
      await file.stream.cancel();
      fail(502,'O serviço não retornou o trecho solicitado.');
    }
    let offset=0;
    const reader=file.stream.getReader();
    const sliced=new ReadableStream({
      async pull(controller){
        let part=await reader.read();
        while(!part.done&&offset+part.value.byteLength<=range.start){
          offset+=part.value.byteLength;
          part=await reader.read();
        }
        if(part.done){controller.close();return;}
        const from=Math.max(0,range.start-offset);
        const to=Math.min(part.value.byteLength,range.end+1-offset);
        offset+=part.value.byteLength;
        if(to>from) controller.enqueue(part.value.subarray(from,to));
        if(offset>range.end){controller.close();await reader.cancel();}
      },
      cancel:reason=>reader.cancel(reason),
    });
    return new Response(sliced,{status:206,headers});
  }
  return new Response(file.stream,{status:range?206:200,headers});
}

export function contentApi({store,secret,clock=Date.now}){
  const available=Boolean(store&&typeof secret==='string'&&secret.length>=32);
  const sessions=available?makeSession(secret,clock):null;
  return async request=>{
    const url=new URL(request.url);
    const action=url.searchParams.get('action')??'status';
    try{
      const active=sessions?.active(request)??false;
      if(action==='status'&&request.method==='GET') return json({available,active});
      if(!available) return reject(503,'Armazenamento privado indisponível.');
      const writing=request.method==='POST';
      if(writing&&request.headers.get('origin')!==url.origin) return reject(403,'Abra a central neste mesmo endereço.');
      if(action==='login'&&writing){
        const {key}=await readSmallJson(request);
        return sessions.authenticate(key)?json({active:true},200,{'Set-Cookie':sessions.issue()}):reject(403,'Chave de acesso inválida.');
      }
      if(!active) return reject(401,'Entre na biblioteca privada.');
      if(!writing){
        if(!['GET','HEAD'].includes(request.method)) return reject(405,'Método indisponível.');
        const {records}=await store.load();
        if(action==='queue'&&request.method==='GET') return json({records:records.map(publicRow),topics,partBytes:PART_BYTES,quotaBytes:QUOTA_BYTES});
        if(action==='catalog'&&request.method==='GET') return json(buildCatalog(records));
        if(action==='media') return await streamMedia(store,identify(records,url.searchParams.get('id')),request);
        return reject(404,'Operação não encontrada.');
      }
      if(action==='logout') return json({active:false},200,{'Set-Cookie':sessions.clear()});
      const input=await readSmallJson(request);
      if(action==='begin'){
        const {row,duplicate}=await reserve(store,input,clock);
        return json({record:publicRow(row),duplicate});
      }
      if(action==='grant'){
        const row=identify((await store.load()).records,input.id);
        if(row.status!=='uploading'||!row.upload) return reject(409,'O arquivo não tem partes aguardando envio.');
        return json({path:row.path,...row.upload,mime:row.mime,token:await store.grant(row)});
      }
      if(action==='part'){
        const record=await update(store,records=>{
          const row=identify(records,input.id);
          if(row.status!=='uploading') fail(409,'A transferência já saiu da fila de envio.');
          if(!Number.isSafeInteger(input.partNumber)||input.partNumber<1||input.partNumber>Math.ceil(row.size/PART_BYTES)||
            typeof input.etag!=='string'||!/^[A-Za-z0-9"-]{8,150}$/.test(input.etag)) fail(400,'Parte de upload inválida.');
          row.parts=row.parts.filter(part=>part.partNumber!==input.partNumber).concat({partNumber:input.partNumber,etag:input.etag});
          return {write:true,value:row};
        });
        return json({record:publicRow(record)});
      }
      if(action==='finish') return json({record:publicRow(await finish(store,input.id))});
      if(action==='unpublish'){
        const record=await update(store,records=>{
          const row=identify(records,input.id);
          if(row.status==='review') return {value:row};
          if(row.status!=='ready') fail(409,'Este material ainda não está disponível.');
          row.status='review';
          return {write:true,value:row};
        });
        return json({record:publicRow(record)});
      }
      if(action==='classify'){
        if(!allowedTopic(input.node)) return reject(400,'Selecione um assunto do currículo.');
        const record=await update(store,records=>{
          const row=identify(records,input.id);
          if(!['review','ready'].includes(row.status)) fail(409,'Finalize a verificação primeiro.');
          Object.assign(row,describe({...row,name:row.title,node:input.node,
            course:input.course??row.course,teacher:input.teacher??row.teacher,module:input.module??row.module}),{status:'ready'});
          return {write:true,value:row};
        });
        return json({record:publicRow(record)});
      }
      return reject(404,'Operação não encontrada.');
    }catch(error){
      if(error instanceof Invalid) return reject(error.status,error.message);
      console.error('BBF Content:',action,error?.name??'Error');
      return reject(503,'O serviço privado está temporariamente indisponível. Tente retomar a operação.');
    }
  };
}
