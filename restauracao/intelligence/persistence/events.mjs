import { safeId, version } from '../core/config.mjs';

const education=['lesson_started','lesson_completed','question_answered','hint_requested','solution_viewed','review_completed','diagnostic_completed','mastery_updated','plan_generated','plan_adjusted','study_session_completed'];
const schemas=new Set(education);

export function validateEvent(row) {
  if(!row||row.v!==version.events||!schemas.has(row.type)||!safeId(row.id)||!safeId(row.content)||
    !Number.isSafeInteger(row.at)||row.at<0||row.at>8640000000000000||
    (row.session!=null&&!safeId(row.session))) throw Error('Evento educacional inválido.');
  const data={};
  const source=row.data??{};
  for(const key of ['choice','hint','level','count','seconds']) if(Number.isInteger(source[key])&&source[key]>=0&&source[key]<=10000) data[key]=source[key];
  for(const key of ['correct','assisted','revealed']) if(typeof source[key]==='boolean') data[key]=source[key];
  if(['again','hard','good','easy'].includes(source.grade)) data.grade=source.grade;
  if(safeId(source.skill)) data.skill=source.skill;
  if(safeId(source.family)) data.family=source.family;
  return {id:row.id,v:version.events,at:row.at,type:row.type,content:row.content,session:row.session??null,data};
}

export const event=(id,type,content,at,data={},session=null)=>validateEvent({v:version.events,id,type,content,at,data,session});

export function mergeEvents(...sources) {
  const index=new Map();
  for(const source of sources) for(const item of Array.isArray(source)?source:[]) {
    try {
      const row=validateEvent(item);
      const previous=index.get(row.id);
      if(!previous||JSON.stringify(row)<JSON.stringify(previous)) index.set(row.id,row);
    } catch { /* Ignore unsupported or malformed records on import. */ }
  }
  return [...index.values()].sort((a,b)=>a.at-b.at||a.id.localeCompare(b.id));
}

export function appendEvent(study,row) {
  const checked=validateEvent(row);
  const log=study.events??[];
  if(log.some(prior=>prior.id===checked.id)) return study;
  return {...study,events:[...log,checked]};
}

export function learningEvidence(study) {
  const log=mergeEvents(study.events).filter(row=>row.type==='question_answered'&&typeof row.data.correct==='boolean');
  const ids=new Set(log.map(row=>row.id));
  const native=study.attempts??[];
  const attempted=new Set(native.map(item=>item.question));
  const historical=[...native,...Object.entries(study.answers??{}).filter(([key])=>!attempted.has(key)).map(([question,row])=>({question,...row}))];
  return [...log,...historical.flatMap((row,index)=>{
    const at=Date.parse(row.date+'T12:00:00Z');
    const id=row.id??'legacy:'+index+':'+row.question;
    if(!Number.isFinite(at)||typeof row.correct!=='boolean'||ids.has(id)||!safeId(id)||!safeId(row.question)) return [];
    ids.add(id);
    return [event(id,'question_answered',row.question,at,{correct:row.correct,choice:row.choice,seconds:row.seconds},safeId(row.session)?row.session:null)];
  })].sort((a,b)=>a.at-b.at||a.id.localeCompare(b.id));
}
