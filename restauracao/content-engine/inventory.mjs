import { execFile } from 'node:child_process';
import { createReadStream } from 'node:fs';
import { createHash, randomUUID } from 'node:crypto';
import { copyFile, mkdir, open, readFile, realpath, rename, stat, unlink, writeFile } from 'node:fs/promises';
import { join, extname } from 'node:path';
import { promisify } from 'node:util';
import { curriculum } from '../intelligence/curriculum/graph.mjs';
import { confined, readSource } from './adapters.mjs';

const exec=promisify(execFile);
const rights=new Set(['titular','proprio','licenca-livre']);
const clean=value=>String(value??'').replace(/[\u0000-\u001f\u007f]/g,' ').trim().slice(0,220);
const normalize=value=>clean(value).normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
const classifyRules=[
  [/trigonometr|arco duplo|prostaf[eé]rese|seno e cosseno/,'mat.geo.trigonometria','Trigonometria'],
  [/quadratic|parabol|vertice/,'guia:quadratica','Função quadrática'],
  [/funcao afim|taxa de variacao/,'guia:afim','Função afim'],
  [/cinemat|velocidade media|\bmru\b/,'fis.mec.cinematica','Cinemática'],
  [/estequiom|massa molar|reagente limitante/,'qui.tra.estequiometria','Estequiometria'],
  [/aritmetic|numero inteiro/,'mat.num.aritmetica','Aritmética'],
  [/porcentag|percentual/,'mat.num.porcentagem','Porcentagem'],
  [/eletrostatic|campo eletrico/,'fis.ele.eletrostatica','Eletrostática'],
];

export function classify(row) {
  const body=normalize([row.title,row.ref,row.source].join(' '));
  const matches=classifyRules.filter(([rule])=>rule.test(body));
  const id=matches.length===1?matches[0][1]:null;
  const node=curriculum.nodes.get(id);
  const subject=curriculum.nodes.get(node?.subject)?.name??null;
  const number=body.match(/\baula\s*(\d{1,4})\b/);
  const module=body.match(/\b(?:m|modulo)\s*(\d{1,3})\b/);
  return {node:id,subject,topic:matches.length===1?matches[0][2]:null,confidence:matches.length===1?.85:matches.length?.3:0,
    candidates:matches.map(([,ref])=>ref),lessonNumber:number?Number(number[1]):null,
    module:module?'Módulo '+Number(module[1]):matches.length===1?matches[0][2]:null,
    exam:/es\s*pcex|espcex/.test(body)?'EsPCEx':/\benem\b/.test(body)?'ENEM':null};
}

export async function digest(path) {
  const hash=createHash('sha256');
  for await(const bytes of createReadStream(path)) hash.update(bytes);
  return hash.digest('hex');
}

async function inspectFile(path,kind) {
  if(kind==='pdf') {
    const handle=await open(path,'r');
    try {
      const sample=Buffer.alloc(5);
      await handle.read(sample,0,5,0);
      if(sample.toString()!=='%PDF-') throw Error('Assinatura PDF inválida.');
      return {mime:'application/pdf',duration:null};
    } finally {await handle.close();}
  }
  try {
    const {stdout}=await exec('ffprobe',['-v','error','-show_entries','format=duration,format_name:stream=codec_type,codec_name,width,height','-of','json',path],{timeout:30000,maxBuffer:128000});
    const data=JSON.parse(stdout);
    const video=data.streams?.find(row=>row.codec_type==='video');
    const audio=data.streams?.filter(row=>row.codec_type==='audio')??[];
    const duration=Number(data.format?.duration);
    if(!video||!Number.isFinite(duration)||duration<=0||!video.width||!video.height) throw new Error('Faixa de vídeo ou duração inválida.');
    const container=data.format.format_name.split(',');
    const extension=extname(path).toLowerCase();
    const mime=container.includes('mp4')&&['.mp4','.m4v'].includes(extension)&&video.codec_name==='h264'&&audio.every(row=>row.codec_name==='aac')?'video/mp4':
      container.includes('webm')&&extension==='.webm'&&['vp8','vp9','av1'].includes(video.codec_name)&&audio.every(row=>['opus','vorbis'].includes(row.codec_name))?'video/webm':null;
    return {mime,duration,width:video.width,height:video.height,codec:video.codec_name,container:data.format.format_name};
  } catch(error) {throw Error(error.code==='ENOENT'?'Instale FFprobe para validar vídeo.':'FFprobe não identificou uma mídia utilizável.');}
}

export async function loadInventory(store) {
  try {
    const data=JSON.parse(await readFile(join(store,'inventory.json'),'utf8'));
    if(data.version!==1||!data.items||!data.objects) throw Error('Inventário incompatível.');
    return data;
  } catch(error) {
    if(error.code!=='ENOENT') throw error;
    return {version:1,items:{},objects:{}};
  }
}

async function atomic(store,operation) {
  await mkdir(store,{recursive:true,mode:0o700});
  const folder=await realpath(store);
  const lock=await open(join(folder,'.write-lock'),'wx',0o600).catch(error=>{
    if(error.code==='EEXIST') throw Error('O inventário está em uso. Feche o outro importador. Após uma interrupção forçada, remova .write-lock somente se nenhum importador estiver ativo.');
    throw error;
  });
  const save=async data=>{
    const temp=join(folder,'.inventory-'+randomUUID());
    await writeFile(temp,JSON.stringify(data,null,2)+'\n',{mode:0o600});
    await rename(temp,join(folder,'inventory.json'));
  };
  try {return await operation(folder,await loadInventory(folder),save);}
  finally {
    await lock.close();
    await unlink(join(folder,'.write-lock'));
  }
}

export async function inventoryOf(input,options={}) {
  const source=await readSource(input,options);
  const rows=[];
  for(const row of source.rows) {
    const file=await confined(source.root,row.ref).catch(()=>null);
    rows.push({...row,...classify(row),size:file?.size??row.declaredBytes,duration:row.declaredSeconds,state:file?'identificado':'aguardando arquivo'});
  }
  return rows;
}

export async function ingest(input,store,{limit=10,permission,course,teacher,source,channel,kinds=['video'],signal}={}) {
  if(!rights.has(permission)) throw Error('Indique a permissão de armazenamento confirmada: titular, proprio ou licenca-livre.');
  if(!Number.isInteger(limit)||limit<1||limit>100) throw Error('Limite do lote inválido (1 a 100).');
  const batch=await readSource(input,{source,channel});
  return atomic(store,async(folder,data,save)=>{
    const files=join(folder,'objects');
    await mkdir(files,{mode:0o700,recursive:true});
    const processed=[];
    for(const row of batch.rows) {
      if(processed.length>=limit||signal?.aborted) break;
      if(!kinds.includes(row.kind)) continue;
      if(data.items[row.id]&&['aguardando revisão','disponível','duplicado'].includes(data.items[row.id].state)) {
        const existing=data.items[row.id];
        const file=await confined(batch.root,row.ref).catch(()=>null);
        if(file&&file.size===existing.size&&file.mtimeMs===existing.mtimeMs&&
          await stat(join(files,existing.hash)).catch(()=>null)) continue;
      }
      const {ref,...safe}=row;
      const entry={...safe,...classify(row),course:clean(course)||row.source,teacher:clean(teacher)||null,permission,
        state:'aguardando importação'};
      const old=data.items[row.id];
      data.items[row.id]=entry;
      await save(data);
      let temp;
      try {
        const sourceFile=await confined(batch.root,ref);
        if(!sourceFile.size) throw Error('Arquivo vazio.');
        const hash=await digest(sourceFile.file);
        const target=join(files,hash);
        const stored=data.objects[hash];
        const objectValid=stored?.bytes===sourceFile.size&&(await stat(target).catch(()=>null))?.size===sourceFile.size;
        if(!objectValid) {
          const metadata=await inspectFile(sourceFile.file,row.kind);
          temp=join(files,'.partial-'+randomUUID());
          await copyFile(sourceFile.file,temp);
          if(await digest(temp)!==hash) throw Error('O arquivo mudou durante a cópia. Reimporte a versão estável.');
          await rename(temp,target);
          temp=null;
          data.objects[hash]={hash,kind:row.kind,bytes:sourceFile.size,...metadata};
        }
        const record=data.objects[hash];
        const duplicate=Object.values(data.items).find(value=>value.id!==row.id&&value.hash===hash);
        const possibleVersion=Object.values(data.items).find(value=>value.id!==row.id&&value.hash&&value.hash!==hash&&
          normalize(value.name)===normalize(row.name)&&value.duration&&record.duration&&Math.abs(value.duration-record.duration)<=4);
        Object.assign(entry,{state:old?.state==='disponível'&&old.hash===hash?'disponível':duplicate?'duplicado':'aguardando revisão',
          hash,size:record.bytes,duration:record.duration,mtimeMs:sourceFile.mtimeMs,possibleVersion:possibleVersion?.id,duplicateOf:duplicate?.id});
        if(old?.state==='disponível'&&old.hash===hash) Object.assign(entry,{node:old.node,subject:old.subject,lessonRefs:old.lessonRefs,reviewedAt:old.reviewedAt});
      } catch(error) {
        Object.assign(entry,{state:'falha',error:clean(error.code==='ENOENT'?'Arquivo de mídia ausente na pasta da fonte.':error.message)});
        if(temp) await unlink(temp).catch(()=>{});
      }
      await save(data);
      processed.push(entry);
    }
    return processed;
  });
}

export async function approve(store,id,{node,course,teacher,module,lessonRefs=[]}={}) {
  return atomic(store,async(folder,data,save)=>{
    const item=Object.hasOwn(data.items,id)?data.items[id]:null;
    const selected=curriculum.nodes.get(node);
    const object=data.objects[item?.hash];
    if(!item||!object?.mime||!rights.has(item.permission)||!['aguardando revisão','duplicado','disponível'].includes(item.state)) throw Error('Item indisponível para aprovação. Confira a permissão, a validação e o formato.');
    if(!selected||!['Assunto','Subassunto','Microcompetência'].includes(selected.kind)) throw Error('Vincule explicitamente um assunto ou habilidade do currículo.');
    const bytes=(await stat(join(folder,'objects',item.hash)).catch(()=>null))?.size;
    if(bytes!==object.bytes) throw Error('O arquivo armazenado está ausente ou incompleto.');
    Object.assign(item,{state:'disponível',node,subject:curriculum.nodes.get(selected.subject)?.name,topic:selected.name,
      course:clean(course)||item.course,teacher:clean(teacher)||item.teacher,module:clean(module)||item.module,
      lessonRefs:lessonRefs.filter(key=>/^[a-z0-9:_-]{1,120}$/i.test(key)),reviewedAt:new Date().toISOString()});
    await save(data);
    return item;
  });
}

export function summarize(data) {
  const items=Object.values(data.items);
  const objects=Object.values(data.objects);
  const available=items.filter(row=>row.state==='disponível');
  return {records:items.length,available:available.length,courses:new Set(available.map(row=>row.course)).size,
    modules:new Set(available.filter(row=>row.module).map(row=>row.course+'\n'+row.module)).size,
    allowlistedNodes:new Set(available.map(row=>row.node)).size,
    uniqueObjects:objects.length,bytes:objects.reduce((n,row)=>n+row.bytes,0),duplicates:items.filter(row=>row.duplicateOf).length,
    durationSeconds:[...new Set(available.filter(row=>row.kind==='video').map(row=>row.hash))].reduce((n,key)=>n+(data.objects[key].duration??0),0),
    states:items.reduce((acc,row)=>({...acc,[row.state]:(acc[row.state]??0)+1}),{})};
}
