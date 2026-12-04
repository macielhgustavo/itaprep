import { addDays, dateLabel, today } from '../../study.mjs';
import { learningEvidence } from '../persistence/events.mjs';
import { subjects, microcompetencias, lessons, revision } from './content.mjs';
import { labs } from './labs.mjs';
import { families, fingerprint } from './practice.mjs';

const lessonsById=new Map(lessons.map(row=>[row.id,row]));
const familiesById=new Map(families.map(row=>[row.id,row]));
const day=86400000;
const hierarchy=['Disciplina','Área','Unidade','Assunto','Subassunto','Habilidade','Microcompetência'];

export function createCurriculum(definitions=subjects, details=microcompetencias) {
  const nodes=new Map();
  const create=(id,name,depth,parent,fields={})=>{
    if(nodes.has(id)) throw Error('ID curricular duplicado: '+id);
    nodes.set(id,{id,name,kind:hierarchy[depth],parent,required:[],recommended:[],related:[],version:revision,editorial:'cadastrado',...fields});
  };
  for(const subject of definitions) {
    create(subject.id,subject.name,0,null,{subject:subject.id});
    for(const area of subject.areas) {
      const key=subject.id+'.'+area.id;
      const unit=key+'.unidade';
      create(key,area.label,1,subject.id,{subject:subject.id});
      create(unit,area.unit,2,key,{subject:subject.id});
      for(const [id,name] of area.topics) create(key+'.'+id,name,3,unit,{subject:subject.id,topic:id});
    }
  }
  const micro=[];
  for(const detail of details) {
    const topic=[detail.subject,detail.area,detail.topic].join('.');
    const sub=topic+'.'+detail.subtopic;
    const skill=sub+'.habilidade';
    create(sub,detail.subtopic.replaceAll('-',' '),4,topic,{subject:detail.subject});
    create(skill,detail.name,5,sub,{subject:detail.subject});
    create(detail.id,detail.name,6,skill,detail);
    micro.push(nodes.get(detail.id));
  }
  const order=validateCurriculum(nodes);
  const children=new Map();
  for(const node of nodes.values()) {
    if(!node.parent) continue;
    if(!children.has(node.parent)) children.set(node.parent,[]);
    children.get(node.parent).push(node.id);
  }
  return {nodes,children,order,micro,version:revision};
}

export function validateCurriculum(nodes) {
  const open=new Set(), done=new Set(), ordered=[];
  const visit=id=>{
    if(open.has(id)) throw Error('Ciclo curricular em '+id);
    if(done.has(id)) return;
    const node=nodes.get(id);
    if(!node) throw Error('Dependência curricular ausente: '+id);
    if(typeof id!=='string'||!/^[a-z0-9.:-]+$/.test(id)||!node.name) throw Error('Identidade curricular inválida.');
    open.add(id);
    for(const key of [node.parent,...node.required].filter(Boolean)) visit(key);
    for(const key of [...node.recommended,...node.related]) if(!nodes.has(key)) throw Error('Referência curricular ausente: '+key);
    if(node.kind==='Microcompetência') {
      if(!node.criteria||!Number.isFinite(node.minutes)||node.minutes<=0||!node.sources?.length||
        node.nativeRefs.some(ref=>lessonsById.get(ref)?.skill!==id)||node.templateRefs.some(ref=>familiesById.get(ref)?.skill!==id)||
        node.labRefs.some(ref=>!lessonsById.has(ref))) throw Error('Conteúdo curricular inválido: '+id);
    }
    open.delete(id);
    done.add(id);
    ordered.push(id);
  };
  for(const id of nodes.keys()) visit(id);
  return ordered;
}

export function validateLessons(materials) {
  const kinds=['concept','formula','worked-example','lab','checkpoint','summary'];
  const ids=new Set();
  for(const lesson of materials) {
    if(!lesson.id||ids.has(lesson.id)||!lesson.title||!Number.isFinite(lesson.minutes)||lesson.minutes<=0||
      !Array.isArray(lesson.blocks)||lesson.blocks.length!==kinds.length||
      lesson.blocks.some((block,i)=>block.type!==kinds[i])) throw Error('Estrutura da aula inválida: '+lesson.id);
    for(const item of lesson.blocks) {
      if(item.type==='lab') {
        if(!Object.hasOwn(labs,item.id)) throw Error('Laboratório desconhecido.');
      } else if(item.type==='checkpoint') {
        if(familiesById.get(item.family)?.skill!==lesson.skill||!item.title) throw Error('Verificação incompatível com a aula.');
      } else if(typeof item.body!=='string'||!item.body.trim()||!item.title) throw Error('Bloco textual vazio.');
    }
    ids.add(lesson.id);
  }
  return ids;
}
validateLessons(lessons);
export const curriculum=createCurriculum();

export function evidenceProfile(study,at=Date.now()) {
  const partial=new Map(curriculum.micro.map(node=>[node.id,{attempts:0,eligible:[],direct:new Set(),transfer:new Set(),latest:new Map(),state:'Não avaliado'}]));
  for(const item of learningEvidence(study)) {
    if(item.at>at) continue;
    const family=familiesById.get(item.data.family);
    const row=partial.get(item.data.skill);
    if(!row||family?.skill!==item.data.skill||!fingerprint(family.id,item.content)) continue;
    row.attempts++;
    row.latest.set(family.id,item);
    if(!item.data.correct||item.data.assisted||item.data.revealed) continue;
    row.eligible.push(item);
    (family.kind==='transferencia'?row.transfer:row.direct).add(family.id);
  }
  for(const node of curriculum.micro) {
    const row=partial.get(node.id), criteria=node.criteria;
    const first=row.eligible[0];
    const prior=first?fingerprint(first.data.family,first.content):null;
    const delayed=Boolean(first&&row.eligible.some(item=>{
      const pattern=fingerprint(item.data.family,item.content);
      return pattern&&((prior&&item.data.family===first.data.family&&pattern!==prior)||item.data.family!==first.data.family)&&
        item.at-first.at>=criteria.retentionDays*day;
    }));
    const latest=[...row.latest.values()];
    row.retained=delayed;
    row.last=latest.reduce((max,item)=>Math.max(max,item.at),0)||null;
    row.families=row.transfer.size+row.direct.size;
    const demonstrated=row.direct.size&&row.transfer.size>=criteria.minimumTransferFamilies&&row.families>=criteria.minimumIndependentFamilies&&
      latest.every(item=>item.data.correct&&!item.data.assisted&&!item.data.revealed);
    row.consistent=Boolean(demonstrated&&delayed);
    row.state=row.consistent?'Domínio consistente':demonstrated?'Transferência demonstrada':row.direct.size?'Aplicação direta':row.attempts?'Em desenvolvimento':'Não avaliado';
  }
  return partial;
}

export function learningPath({target,profile,mastery=new Map(),budget,deadline,now,availability=null,alternative=false,enabled,cards={}}) {
  if(!Number.isInteger(budget)||budget<0||budget>5040) throw Error('Disponibilidade inválida.');
  if(deadline&&(!/^\d{4}-\d{2}-\d{2}$/.test(deadline)||!Number.isFinite(Date.parse(deadline))||addDays(deadline,0)!==deadline)) throw Error('Informe uma data válida.');
  const start=today(new Date(now));
  const visited=new Set(), output=[], blockers=[];
  const step=(node,type,ref,minutes)=>output.push({skill:node.id,type,ref,minutes});
  function visit(id, prerequisite=false) {
    if(visited.has(id)) return;
    const node=curriculum.nodes.get(id);
    if(!node||node.kind!=='Microcompetência') throw Error('Microcompetência indisponível.');
    visited.add(id);
    const proof=profile.get(id);
    if(proof?.consistent) return;
    if(prerequisite&&mastery.get(id)?.confidence>=.7&&mastery.get(id)?.p>=.82&&mastery.get(id)?.independent>=5) return;
    for(const key of node.required) visit(key,true);
    if(!alternative) for(const key of node.recommended) visit(key,true);
    if(node.nativeRefs.length) {
      if(!proof?.attempts) step(node,'Diagnóstico',node.templateRefs[0],5);
      if(!proof?.direct.size||proof.state==='Em desenvolvimento') step(node,'Aula e laboratório',node.nativeRefs[0],8);
      if(!proof?.consistent) step(node,'Transferência',node.templateRefs[1],7);
      return;
    }
    if(node.questionRefs.length&&node.lessonRefs.length) {
      step(node,'Fundamento no BBF',node.lessonRefs[0],node.minutes);
      return;
    }
    blockers.push({id:node.id,reason:'Aula ou exercício editorial indisponível'});
  }
  const targets=target?[target]:curriculum.micro.filter(node=>node.nativeRefs.length&&(!enabled||enabled(node))).map(node=>node.id);
  for(const id of targets) visit(id);
  const reviews=Object.entries(cards).filter(([id,card])=>{
    const family=familiesById.get(id);
    return family&&visited.has(family.skill)&&card?.due&&(!deadline||card.due<=deadline);
  }).map(([id,card])=>({skill:familiesById.get(id).skill,type:'Revisão FSRS',ref:id,seed:card.seed,minutes:5,earliest:card.due}))
    .sort((a,b)=>a.earliest.localeCompare(b.earliest)||a.ref.localeCompare(b.ref));
  output.push(...reviews);
  const ready=[];
  const total=output.reduce((n,row)=>n+row.minutes,0);
  let cursor=0;
  const levels=[];
  const limit=deadline&&deadline>=start?Math.min(3660,Math.floor((Date.parse(deadline)-Date.parse(start))/day)+1):deadline?0:366;
  const dayMinutes=availability?.length===7?availability:null;
  let date=start, remaining=0, elapsed=0, weekBudget=budget, week='';
  for(let offset=0;offset<limit&&cursor<output.length;offset++) {
    date=addDays(start,offset);
    const weekday=(new Date(date+'T12:00:00Z').getUTCDay()+6)%7;
    const monday=addDays(date,-weekday);
    if(week!==monday) {week=monday;weekBudget=budget;}
    const daily=dayMinutes?dayMinutes[weekday]:weekday<5?Math.floor(budget/5)+Number(weekday<budget%5):0;
    remaining=Math.min(daily,weekBudget);
    while(cursor<output.length&&output[cursor].minutes<=remaining&&(!output[cursor].earliest||output[cursor].earliest<=date)) {
      const item=output[cursor++];
      ready.push({...item,date});
      remaining-=item.minutes;
      weekBudget-=item.minutes;
      elapsed+=item.minutes;
    }
  }
  const grouped=new Map();
  for(const {date,minutes} of ready) {
    const month=date.slice(0,7);
    grouped.set(month,(grouped.get(month)??0)+minutes);
  }
  for(const [month,minutes] of grouped) levels.push({month:dateLabel(month+'-01',{month:'long',year:'numeric'}),minutes});
  return {output,ready,blockers,total,elapsed,unplaced:output.length-ready.length,recognized:targets.length,levels,deadline:deadline||null};
}
