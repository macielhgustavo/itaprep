import { classify } from '../content-engine/inventory.mjs';
import { curriculum } from '../intelligence/curriculum/graph.mjs';

const clean=(value,max=140)=>typeof value==='string' ? value.replace(/[\u0000-\u001f\u007f]/g,' ').trim().slice(0,max) : '';
export const formats={'video/mp4':'mp4','video/webm':'webm','application/pdf':'pdf'};
export const permissions=new Set(['titular','proprio','licenca-livre']);
const nodeKinds=new Set(['Assunto','Subassunto','Microcompetência']);
export const topics=[...curriculum.nodes.values()].filter(node=>nodeKinds.has(node.kind))
  .map(node=>({id:node.id,title:node.name,subject:curriculum.nodes.get(node.subject)?.name}));
const topicById=new Map(topics.map(node=>[node.id,node]));
const media='/api/content?action=media&id=';

export function describe(input){
  const ref=clean(input.name);
  const title=clean(input.title)||ref.replace(/\.[^.]+$/,'');
  const hints=classify({title,ref,source:''});
  const knownCourse=/\bfull\s+espcex\b/i.test(ref+' '+title)?'Full EsPCEx':'';
  const knownTeacher=/(?:^|[ _–-])(?:prof(?:essor(?:a)?)?\.?)[ _]+([\p{L}]+(?:[ _][\p{L}]+){0,2})(?=[ _]*[–-]|$)/iu.exec(title)?.[1];
  const node=topicById.get(input.node || hints.node);
  return {title,course:clean(input.course)||knownCourse||'Biblioteca privada',teacher:clean(input.teacher)||knownTeacher?.replaceAll('_',' ')||null,
    module:clean(input.module)||hints.module,lessonNumber:hints.lessonNumber,exam:hints.exam,
    node:node?.id??null,subject:node?.subject??null,topic:node?.title??null};
}

export function buildCatalog(records){
  const groups=new Map(), documents=new Map();
  const ready=records.filter(row=>row.status==='ready');
  for(const row of ready){
    const url=media+row.id;
    if(row.mime==='application/pdf'){
      const area=row.subject??row.course;
      if(!documents.has(area)) documents.set(area,{area,items:[]});
      documents.get(area).items.push({title:row.title,href:url,hosted:url});
      continue;
    }
    const title=[row.course,row.teacher,row.module].filter(Boolean).join(' · ');
    const id='online:'+encodeURIComponent(JSON.stringify([row.course,row.teacher,row.module,row.subject]));
    if(!groups.has(id)) groups.set(id,{id,title,section:row.subject,items:[],href:'#aulas',private:true});
    const materials=ready.filter(file=>file.mime==='application/pdf'&&file.course===row.course&&file.node===row.node)
      .map(file=>({title:file.title,href:media+file.id,hosted:media+file.id}));
    groups.get(id).items.push({key:'privado-online:'+row.id,title:row.title,position:row.lessonNumber??9999,
      duration:Math.ceil(row.duration/60)+' min',durationSeconds:row.duration,hosted:url,private:true,
      curriculumNode:row.node,course:row.course,teacher:row.teacher,exam:row.exam,libraryTopic:row.topic,
      lessonRefs:curriculum.nodes.get(row.node)?.lessonRefs??[],materials});
  }
  for(const group of groups.values()) group.items.sort((a,b)=>a.position-b.position||a.title.localeCompare(b.title,'pt-BR'));
  return {version:1,groups:[...groups.values()],documents:[...documents.values()]};
}

export const allowedTopic=id=>topicById.get(id);
