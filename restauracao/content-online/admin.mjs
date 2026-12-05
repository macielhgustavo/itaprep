import { uploadPart } from '@vercel/blob/client';
import { sha256 } from '@noble/hashes/sha256';
import { bytesToHex } from '@noble/hashes/utils';

const $=selector=>document.querySelector(selector);
const form=$('#import-form');
const miB=1024*1024;
const mimeByExt={mp4:'video/mp4',webm:'video/webm',pdf:'application/pdf'};
const names={uploading:'Aguardando envio',verifying:'Verificando arquivo',review:'Revisar assunto',ready:'Disponível',failed:'Falha de integridade'};
const sizeLabel=bytes=>new Intl.NumberFormat('pt-BR',{maximumFractionDigits:1}).format(bytes/miB)+' MiB';
let records=[],topics=[],files=[],exportName='',partBytes,quotaBytes,busy=null;
const report=message=>{$('#notice').textContent=message;};
const el=(tag,content,props={})=>Object.assign(document.createElement(tag),props,{textContent:content});
try{document.documentElement.dataset.theme=localStorage.getItem('bbf.theme')??'system';}catch{}

async function api(action,body,signal){
  const response=await fetch('/api/content?action='+action,{cache:'no-store',signal,
    ...(body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})});
  const data=await response.json().catch(()=>({}));
  if(!response.ok) throw Error(data.error||'O serviço da biblioteca está indisponível.');
  return data;
}

const isFile=file=>Object.hasOwn(mimeByExt,file.name.split('.').at(-1).toLowerCase());
const selectedCount=()=>{
  $('#selection').textContent=files.length?files.length+' arquivos · '+sizeLabel(files.reduce((n,row)=>n+row.file.size,0)):'';
};
$('#files').addEventListener('change',event=>{
  $('#folder').value='';
  exportName='';
  files=[...event.target.files].filter(isFile).map(file=>({file}));
  selectedCount();
});
$('#folder').addEventListener('change',async event=>{
  $('#files').value='';
  exportName='';
  files=[];
  const input=[...event.target.files];
  const manifests=input.filter(file=>file.name==='result.json');
  try{
    if(manifests.length!==1||manifests[0].size>20*miB) throw Error('Selecione a pasta de uma exportação individual em JSON.');
    const manifest=manifests[0];
    const data=JSON.parse(await manifest.text());
    if(!Array.isArray(data.messages)) throw Error('Exporte apenas a conversa autorizada no Telegram Desktop.');
    const prefix=manifest.webkitRelativePath.slice(0,-manifest.name.length);
    const byPath=new Map(input.filter(isFile).map(file=>[file.webkitRelativePath,file]));
    const seen=new Set();
    for(const message of data.messages){
      if(message.type!=='message'||typeof message.file!=='string'||seen.has(message.file)) continue;
      const file=byPath.get(prefix+message.file);
      if(!file) continue;
      const text=Array.isArray(message.text)?message.text.map(part=>typeof part==='string'?part:part?.text??'').join(''):message.text;
      const title=typeof text==='string'?text.split('\n').find(line=>line.trim()&&!line.includes('://')&&!line.startsWith('#')):undefined;
      files.push({file,title});
      seen.add(message.file);
    }
    exportName=typeof data.name==='string'?data.name:'';
    if(!files.length) throw Error('A pasta selecionada não contém vídeos ou PDFs referenciados pelo manifesto.');
    report('Seleção pronta para conferir e enviar.');
  }catch(error){report(error.message);}
  selectedCount();
});

function optionList(select,placeholder,selected=''){
  select.replaceChildren(el('option',placeholder,{value:''}));
  for(const item of topics) select.append(el('option',item.subject+' · '+item.title,{value:item.id}));
  select.value=selected;
}

function remember(row){
  records=[row,...records.filter(item=>item.id!==row.id)].sort((a,b)=>b.createdAt.localeCompare(a.createdAt));
}

function draw(){
  $('#usage').textContent=sizeLabel(records.reduce((total,row)=>total+row.size,0))+' reservados de '+sizeLabel(quotaBytes);
  const queue=$('#queue');
  queue.replaceChildren();
  if(!records.length){queue.append(el('p','Nenhuma importação enviada.'));return;}
  for(const row of records){
    const line=el('article','',{className:'queue-item'});
    const summary=el('div','');
    summary.append(el('strong',row.title),el('p',[row.subject,row.course,row.teacher,row.module].filter(Boolean).join(' · ')),
      el('p',(row.duration?Math.ceil(row.duration/60)+' min · ':'')+sizeLabel(row.size)));
    const detail=el('div','',{className:'details'});
    detail.append(el('strong',names[row.status]??row.status,{className:row.status==='failed'?'failure':''}));
    if(row.status==='uploading'){
      const progress=document.createElement('progress');
      progress.max=row.size;
      progress.value=row.parts.reduce((total,part)=>total+Math.min(partBytes,row.size-(part-1)*partBytes),0);
      progress.setAttribute('aria-label','Envio de '+row.title);
      detail.append(progress,el('p','Selecione o mesmo arquivo para retomar.'));
    }
    if(row.status==='verifying'){
      const retry=el('button','Retomar verificação',{type:'button'});
      retry.onclick=()=>task(async()=>{
        remember((await api('finish',{id:row.id})).record);
        draw();
        report('Verificação atualizada.');
      });
      detail.append(retry);
    }
    if(row.error) detail.append(el('p',row.error));
    line.append(summary,detail);
    if(['review','ready'].includes(row.status)){
      const edit=document.createElement('details');
      const heading=el('summary',row.status==='review'?'Vincular ao currículo':'Editar classificação');
      const classify=document.createElement('form');
      const fields=el('div','',{className:'review-fields'});
      for(const [name,title] of [['course','Curso'],['teacher','Professor'],['module','Módulo'],['node','Assunto']]){
        const label=el('label',title);
        const input=document.createElement(name==='node'?'select':'input');
        input.name=name;
        input.value=row[name]??'';
        if(name==='node'){input.required=true;optionList(input,'Selecione o assunto',row.node??'');}
        else input.maxLength=140;
        label.append(input);
        fields.append(label);
      }
      const actions=el('div','',{className:'actions'});
      actions.append(el('button',row.status==='review'?'Publicar na biblioteca':'Salvar vínculo',{type:'submit'}));
      if(row.status==='ready'){
        const hide=el('button','Ocultar da biblioteca',{type:'button'});
        hide.onclick=()=>task(async()=>{
          remember((await api('unpublish',{id:row.id})).record);
          draw();
          report('Material oculto da biblioteca. O arquivo continua na fila.');
        });
        actions.append(hide);
      }
      classify.append(fields,actions);
      classify.onsubmit=event=>{
        event.preventDefault();
        task(async()=>{
          const input=Object.fromEntries(new FormData(classify));
          remember((await api('classify',{id:row.id,...input})).record);
          draw();
          report('Classificação atualizada. O material está disponível no BBF.');
        });
      };
      edit.append(heading,classify);
      edit.className='queue-review';
      line.append(edit);
    }
    queue.append(line);
  }
}

async function refresh(){
  const data=await api('queue');
  ({records,topics,partBytes,quotaBytes}=data);
  optionList($('#node'),'Sugerir automaticamente',$('#node').value);
  draw();
}

async function display(){
  const {available,active}=await api('status');
  $('#login').hidden=!available||active;
  $('#logout').hidden=!active;
  $('#workspace').hidden=!active;
  report(available?'':'A central aguarda a ativação do armazenamento privado.');
  if(active) await refresh();
}

async function task(operation){
  try{await operation();}catch(error){report(error.message);}
}

function duration(file){
  const url=URL.createObjectURL(file);
  const video=document.createElement('video');
  video.preload='metadata';
  return new Promise((resolve,reject)=>{
    const stop=(seconds)=>{
      clearTimeout(timer);
      video.removeAttribute('src');
      video.load();
      URL.revokeObjectURL(url);
      Number.isFinite(seconds)&&seconds>0?resolve(seconds):reject(Error('Não foi possível ler este vídeo no navegador.'));
    };
    const timer=setTimeout(()=>stop(NaN),20_000);
    video.onloadedmetadata=()=>{const seconds=video.duration;stop(seconds);};
    video.onerror=()=>stop(NaN);
    video.src=url;
  });
}

async function digest(file,signal){
  const hash=sha256.create();
  for(let offset=0;offset<file.size;offset+=miB){
    signal.throwIfAborted();
    hash.update(new Uint8Array(await file.slice(offset,offset+miB).arrayBuffer()));
  }
  return bytesToHex(hash.digest());
}

async function send({file,title},metadata,signal){
  if(file.size>quotaBytes) throw Error('Arquivo maior que a cota desta biblioteca.');
  report('Conferindo '+file.name+'…');
  const mime=mimeByExt[file.name.split('.').at(-1).toLowerCase()];
  const sha256=await digest(file,signal);
  let record=records.find(row=>row.id===sha256);
  if(!record||record.status==='uploading'){
    const begin=await api('begin',{...metadata,name:file.name,title,sha256,mime,size:file.size,
      duration:mime.startsWith('video/')?await duration(file):null},signal);
    record=begin.record;
    remember(record);
    draw();
  }
  if(['ready','review','failed'].includes(record.status)) return 'existing';
  if(record.status==='uploading'){
    let grant=await api('grant',{id:record.id},signal);
    let issued=Date.now();
    for(let index=0;index<Math.ceil(file.size/partBytes);index++){
      const partNumber=index+1;
      if(record.parts.includes(partNumber)) continue;
      signal.throwIfAborted();
      if(Date.now()-issued>15*60_000){grant=await api('grant',{id:record.id},signal);issued=Date.now();}
      report('Enviando '+record.title+' · parte '+partNumber+' de '+Math.ceil(file.size/partBytes)+'…');
      const part=await uploadPart(grant.path,file.slice(index*partBytes,(index+1)*partBytes,grant.mime),
        {access:'private',key:grant.key,uploadId:grant.uploadId,token:grant.token,partNumber,abortSignal:signal});
      record=(await api('part',{id:record.id,partNumber,etag:part.etag},signal)).record;
      remember(record);
      draw();
    }
  }
  report('Verificando a integridade de '+record.title+'…');
  remember((await api('finish',{id:record.id},signal)).record);
  draw();
  return 'done';
}

$('#login').addEventListener('submit',event=>{
  event.preventDefault();
  task(async()=>{
    await api('login',{key:$('#access-key').value});
    $('#access-key').value='';
    await display();
    $('#files').focus();
  });
});
$('#logout').onclick=()=>{if(!busy) task(async()=>{await api('logout',{});$('#queue').replaceChildren();files=[];form.reset();selectedCount();await display();});};
$('#refresh').onclick=()=>task(refresh);
$('#pause').onclick=()=>busy?.abort();
form.addEventListener('submit',async event=>{
  event.preventDefault();
  if(busy||!files.length){if(!busy) report('Selecione pelo menos um vídeo ou PDF.');return;}
  const batch=[...files];
  const metadata=Object.fromEntries(new FormData(form));
  if(!metadata.course) metadata.course=exportName;
  busy=new AbortController();
  $('#send').disabled=true;
  $('#pause').hidden=false;
  $('#logout').disabled=true;
  const errors=[];
  let skipped=0;
  try{
    for(const selection of batch){
      if(busy.signal.aborted) break;
      try{if(await send(selection,metadata,busy.signal)==='existing') skipped++;}
      catch(error){if(!busy.signal.aborted) errors.push(selection.file.name+' — '+error.message);}
    }
    if(busy.signal.aborted) report('Envio pausado. Selecione os mesmos arquivos para continuar.');
    else if(errors.length) report(errors.join(' | '));
    else report('Fila atualizada.'+(skipped?' '+skipped+' arquivos já estavam registrados.':' Confira os vínculos pendentes abaixo.'));
  }finally{
    busy=null;
    $('#send').disabled=false;
    $('#pause').hidden=true;
    $('#logout').disabled=false;
  }
});
task(display);
