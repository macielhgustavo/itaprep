import { createHash } from 'node:crypto';
import { readdir, readFile, realpath, stat } from 'node:fs/promises';
import { basename, dirname, extname, isAbsolute, join, relative, resolve } from 'node:path';

const extensions=new Map([['.mp4','video'],['.m4v','video'],['.mov','video'],['.webm','video'],['.mkv','video'],['.pdf','pdf']]);
const text=value=>String(value??'').replace(/https?:\/\/\S+|tg:\/\/\S+/gi,'').replace(/[\u0000-\u001f\u007f]/g,' ').replace(/\s+/g,' ').trim().slice(0,230);
const caption=value=>Array.isArray(value)?value.map(part=>typeof part==='string'?part:part?.text??'').join(''):value;
const kind=path=>extensions.get(extname(path).toLowerCase());
export const hashText=value=>createHash('sha256').update(value).digest('hex');

export async function confined(root,ref) {
  if(typeof ref!=='string'||isAbsolute(ref)||ref.includes('\\')||ref.split('/').includes('..')||ref.includes('\0')) throw Error('Caminho inválido na fonte.');
  const file=await realpath(resolve(root,ref));
  const rel=relative(root,file);
  if(!rel||rel==='..'||rel.startsWith('..'+(process.platform==='win32'?'\\':'/'))||isAbsolute(rel)) throw Error('Referência fora da pasta indicada.');
  const info=await stat(file);
  if(!info.isFile()) throw Error('A referência não aponta para um arquivo.');
  return {file,size:info.size,mtimeMs:info.mtimeMs};
}

function candidate(source,ref,id,fields={}) {
  const name=text(basename(ref));
  if(!kind(name)) return null;
  return {id:hashText(source+'\n'+id),source,ref,name,kind:kind(name),title:text(fields.title)||text(name.slice(0,-extname(name).length)),
    declaredSeconds:Number.isFinite(fields.duration)&&fields.duration>0?fields.duration:null,declaredBytes:Number.isSafeInteger(fields.bytes)&&fields.bytes>0?fields.bytes:null,
    originId:typeof id==='number'?String(id):undefined};
}

function jsonRows(document,source,channel) {
  let messages=document.messages;
  if(!messages&&Array.isArray(document.chats?.list)) {
    if(!channel) throw Error('Selecione o canal exportado com --channel.');
    const chats=document.chats.list.filter(chat=>chat.name===channel||String(chat.id)===channel);
    if(chats.length!==1) throw Error('Seleção do canal ausente ou ambígua.');
    messages=chats[0].messages;
  } else if(channel&&channel!==document.name&&channel!==String(document.id)) throw Error('O export não corresponde ao canal solicitado.');
  if(!Array.isArray(messages)) throw Error('O JSON não segue o formato de exportação de mensagens do Telegram.');
  return messages.flatMap(row=> {
    const path=row.file;
    if(row.type!=='message'||typeof path!=='string') return [];
    const item=candidate(source,path,row.id??path,{title:caption(row.text),duration:row.duration_seconds,bytes:row.file_size});
    return item?[item]:[];
  });
}

const entities={'amp':'&','lt':'<','gt':'>','quot':'"','apos':"'","nbsp":" "};
function decode(value) {
  return value.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi,(entity,key)=>{
    if(Object.hasOwn(entities,key)) return entities[key];
    if(key[0]!=='#') return entity;
    const code=key[1]?.toLowerCase()==='x'?parseInt(key.slice(2),16):Number(key.slice(1));
    return code>0&&code<=0x10ffff?String.fromCodePoint(code):entity;
  });
}

function htmlRows(input,source) {
  // Telegram Desktop writes local attachment links in the message blocks.
  return input.split(/(?=<div\s+[^>]*\bid=["']message-?\d+["'])/i).flatMap(part=>{
    const id=part.match(/<div\s+[^>]*\bid=["']message(-?\d+)["']/i)?.[1];
    if(!id) return [];
    const links=[...part.matchAll(/\b(?:href|src)\s*=\s*["']([^"']+)["']/gi)];
    const body=part.match(/<div\s+class=["']text["'][^>]*>([\s\S]*?)<\/div>/i)?.[1]??'';
    const refs=new Set();
    for(const [,raw] of links) {
      try {
        const path=decodeURIComponent(decode(raw));
        if(!/^(?:https?:|tg:|data:|#|\/)/i.test(path)&&kind(path)) refs.add(path);
      } catch { /* A malformed export link cannot identify a file. */ }
    }
    return [...refs].map((path,i)=>candidate(source,path,id+':'+i,{title:decode(body.replace(/<[^>]*>/g,' '))})).filter(Boolean);
  });
}

async function folderRows(root,folder,source) {
  const entries=(await readdir(folder,{withFileTypes:true})).sort((a,b)=>a.name.localeCompare(b.name));
  const rows=[];
  for(const entry of entries) {
    const path=join(folder,entry.name);
    if(entry.isDirectory()) rows.push(...await folderRows(root,path,source));
    else if(entry.isFile()) {
      const ref=relative(root,path).split(process.platform==='win32'?'\\':'/').join('/');
      const item=candidate(source,ref,ref);
      if(item) rows.push(item);
    }
  }
  return rows;
}

export async function readSource(input,options={}) {
  const path=await realpath(input);
  const info=await stat(path);
  const root=info.isDirectory()?path:dirname(path);
  const source=text(options.source)||text(basename(root));
  let rows;
  if(info.isDirectory()) rows=await folderRows(root,path,source);
  else if(extname(path).toLowerCase()==='.json') {
    const manifest=JSON.parse(await readFile(path,'utf8'));
    rows=manifest.format==='bbf-content-manifest-v1'
      ? manifest.items.map((row,i)=>candidate(source,row.ref,row.originId??i,{title:row.title})).filter(Boolean)
      : jsonRows(manifest,source,options.channel);
  } else if(/\.html?$/i.test(path)) {
    if(!/^messages(?:\d+)?\.html?$/i.test(basename(path))) throw Error('Selecione o arquivo messages.html de um único canal.');
    const pages=(await readdir(root)).filter(name=>/^messages(?:\d+)?\.html?$/i.test(name)).sort((a,b)=>a.localeCompare(b,undefined,{numeric:true}));
    rows=(await Promise.all(pages.map(name=>readFile(join(root,name),'utf8').then(html=>htmlRows(html,source))))).flat();
  } else {
    const item=candidate(source,basename(path),basename(path));
    rows=item?[item]:[];
  }
  return {root,rows:[...new Map(rows.map(row=>[row.id,row])).values()]};
}
