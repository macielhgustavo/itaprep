import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { lstat, readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join } from 'node:path';
import { loadInventory } from './inventory.mjs';

const root=new URL('../',import.meta.url);
const mime={'.mjs':'text/javascript; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.html':'text/html; charset=utf-8','.woff2':'font/woff2'};
const matchHash=/^[a-f0-9]{64}$/;
const hash=value=>createHash('sha256').update(value).digest('base64url');
const span=seconds=>Math.ceil(seconds/60);
const security={
  'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Cache-Control':'no-store','Cross-Origin-Resource-Policy':'same-origin',
  'Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self'; font-src 'self'; frame-src 'self' https://drive.google.com; media-src 'self' blob:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'",
};
const send=(response,status,headers={},body)=>response.writeHead(status,{...security,...headers}).end(body);
const json=(response,value)=>send(response,200,{'Content-Type':'application/json'},JSON.stringify(value));

export function byteRange(value,length) {
  if(value==null) return null;
  const range=/^bytes=(\d{0,16})-(\d{0,16})$/.exec(value);
  if(!range||!range[1]&&!range[2]||!length) return false;
  const start=range[1]?Number(range[1]):Math.max(0,length-Number(range[2]));
  const end=range[1]&&range[2]?Math.min(length-1,Number(range[2])):length-1;
  if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||end<start||start>=length) return false;
  return {start,end};
}

export async function makeServer(store,{code=randomBytes(18).toString('base64url')}={}) {
  const secret=Buffer.from(code);
  const sessions=new Map();
  const worker=await readFile(new URL('sw.js',root),'utf8');
  const staticPaths=new Set(['/index.html',...([...worker.matchAll(/^  '(\/[^']+)',$/gm)].map(([,path])=>path))]);
  const isValid=(request)=>{
    const token=request.headers.cookie?.match(/(?:^|;\s*)bbf_private=([a-zA-Z0-9_-]{40,48})(?:;|$)/)?.[1];
    return token&&sessions.get(token)>Date.now();
  };
  const approved=async()=>{
    const data=await loadInventory(store);
    const rows=[];
    for(const item of Object.values(data.items)) {
      const object=data.objects[item.hash];
      if(item.state!=='disponível'||!matchHash.test(item.id)||!matchHash.test(item.hash)||!object?.mime) continue;
      const file=join(store,'objects',item.hash);
      const info=await lstat(file).catch(()=>null);
      if(!info?.isFile()||info.size!==object.bytes) continue;
      rows.push({item,object,file});
    }
    return rows;
  };
  const server=createServer(async(request,response)=>{
    try {
      const host='127.0.0.1:'+server.address().port;
      if(request.headers.host!==host) return send(response,403);
      const origin='http://'+host;
      if(!request.url?.startsWith('/')||request.url.startsWith('//')) return send(response,400);
      const path=new URL(request.url,origin).pathname;
      if(path==='/__bbf/login'&&request.method==='POST') {
        const ownOrigin=request.headers.origin===origin;
        const ownNavigation=request.headers['sec-fetch-site']==='same-origin'&&request.headers['sec-fetch-mode']==='navigate'&&
          (request.headers.origin==='null'||request.headers.origin===undefined);
        if(!ownOrigin&&!ownNavigation) return send(response,403,{'Content-Type':'text/plain; charset=utf-8'},'Volte ao formulário na página local para entrar.');
        const chunks=[];
        for await (const part of request) {
          chunks.push(part);
          if(chunks.reduce((size,chunk)=>size+chunk.length,0)>256) return send(response,413);
        }
        const given=Buffer.from(new URLSearchParams(Buffer.concat(chunks).toString()).get('codigo')??'');
        if(given.length!==secret.length||!timingSafeEqual(given,secret)) return send(response,403,{'Content-Type':'text/plain; charset=utf-8'},'Código de acesso inválido. Volte ao formulário local.');
        const now=Date.now();
        for(const [session,expiry] of sessions) if(expiry<=now) sessions.delete(session);
        const token=randomBytes(32).toString('base64url');
        sessions.set(token,now+12*3600000);
        return send(response,303,{Location:'/','Set-Cookie':'bbf_private='+token+'; Path=/; HttpOnly; SameSite=Strict; Max-Age=43200'});
      }
      const read=request.method==='GET'||request.method==='HEAD';
      if(!read) return send(response,405,{Allow:'GET, HEAD'});
      if(path.startsWith('/__bbf/')) {
        if(!isValid(request)) return send(response,401);
        if(path==='/__bbf/catalog') {
          const data=await approved();
          const groups=new Map();
          const docs=new Map();
          const clips=data.filter(row=>row.item.kind==='video');
          for(const {item,object} of data) {
            const url='/__bbf/media/'+item.id;
            if(item.kind==='pdf') {
              const area=item.subject??'Biblioteca privada';
              if(!docs.has(area)) docs.set(area,{area,items:[]});
              docs.get(area).items.push({title:item.title,href:url,hosted:url});
              continue;
            }
            const title=[item.course,item.teacher,item.module].filter(Boolean).join(' · ');
            const id='privado-'+hash(title+'\n'+item.subject);
            if(!groups.has(id)) groups.set(id,{id,title,section:item.subject,items:[],href:'#aulas',private:true});
            const materials=data.filter(row=>row.item.kind==='pdf'&&row.item.course===item.course&&row.item.node===item.node)
              .map(row=>({title:row.item.title,href:'/__bbf/media/'+row.item.id,hosted:'/__bbf/media/'+row.item.id}));
            groups.get(id).items.push({key:'privado:'+item.id,title:item.title,position:item.lessonNumber??9999,duration:span(object.duration)+' min',
              durationSeconds:object.duration,hosted:url,private:true,curriculumNode:item.node,course:item.course,teacher:item.teacher,
              exam:item.exam,libraryTopic:item.topic,lessonRefs:item.lessonRefs??[],materials});
          }
          for(const group of groups.values()) group.items.sort((a,b)=>a.position-b.position||a.title.localeCompare(b.title));
          return json(response,{version:1,groups:[...groups.values()],documents:[...docs.values()],clips:clips.length});
        }
        const id=path.split('/').at(-1);
        if(!path.startsWith('/__bbf/media/')||!matchHash.test(id)) return send(response,404);
        const row=(await approved()).find(entry=>entry.item.id===id);
        if(!row) return send(response,404);
        const size=row.object.bytes;
        const range=byteRange(request.headers.range,size);
        if(range===false) return send(response,416,{'Content-Range':'bytes */'+size});
        const headers={...security,'Accept-Ranges':'bytes','Content-Type':row.object.mime,
          'Content-Length':range?range.end-range.start+1:size,...(range?{'Content-Range':'bytes '+range.start+'-'+range.end+'/'+size}:{})};
        response.writeHead(range?206:200,headers);
        if(request.method==='HEAD') return response.end();
        const stream=createReadStream(row.file,range??{});
        stream.on('error',()=>response.destroy());
        response.on('close',()=>stream.destroy());
        return stream.pipe(response);
      }
      if(path==='/sw.js') return send(response,200,{'Content-Type':'text/javascript; charset=utf-8'},
        "self.addEventListener('install',()=>self.skipWaiting()); self.addEventListener('activate',e=>e.waitUntil(self.registration.unregister()));");
      const file=path==='/'?'/index.html':path;
      if(!staticPaths.has(file)) return send(response,404);
      if(!isValid(request)) {
        if(file!=='/index.html') return send(response,401);
        const body='<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>BBF privado</title><main><h1>Biblioteca privada do BBF</h1><p>Use o código exibido no terminal local.</p><form method="post" action="/__bbf/login"><label>Código de acesso <input name="codigo" required type="password" autocomplete="off"></label><button>Entrar</button></form></main></html>';
        return send(response,200,{'Content-Type':'text/html; charset=utf-8'},request.method==='HEAD'?undefined:body);
      }
      const body=await readFile(new URL(file.slice(1),root)).catch(()=>null);
      if(!body) return send(response,404);
      return send(response,200,{'Content-Type':mime[extname(file)]??'application/octet-stream','Content-Length':body.length},request.method==='HEAD'?undefined:body);
    } catch {if(!response.headersSent) send(response,500);else response.destroy();}
  });
  return {server,code};
}
