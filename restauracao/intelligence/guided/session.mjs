import { byTime } from '../../calendar.mjs';
import { metadata } from '../../learning.mjs';
import { addDays } from '../../study.mjs';
import { familyOf } from '../mastery/model.mjs';
import { dueCard } from '../memory/fsrs.mjs';
import { nextActions } from '../recommendations/next.mjs';
import { curatedSkills, trails } from './trails.mjs';

export const durations=[15,25,40,60];
const reviewsMinutes=5;
const exerciseMinutes=5;
const theoryMinutes=8;
const step=(kind,content,minutes,fields={})=>({kind,content,minutes,...fields});
const didLesson=(study,progress,id)=>Boolean(progress[id]||study.completed[id]);
const belongs=(item,skill,graph)=>graph.byQuestion.get(item.id)===skill.id;
export const stepKey=item=>item.kind+':'+item.content;

export function guidedPlan({budget,trail='',date,now,study,progress,questions,index,graph,assessment}) {
  if(!durations.includes(budget)) throw Error('Selecione um tempo de estudo.');
  const byQuestion=new Map(questions.map(question=>[question.id,question]));
  const metadataFor=question=>metadata(question,index);
  const picked=trails.find(row=>row.id===trail);
  const allowed=study.preferences?.subjects??[];
  const within=question=>!picked||picked.skills.some(skill=>belongs(question,skill,graph));
  const sessions=[];
  let remaining=budget;
  const add=item=>{
    if(item.minutes>remaining||sessions.some(row=>row.content===item.content)) return false;
    sessions.push(item);
    remaining-=item.minutes;
    return true;
  };
  const due=Object.entries(study.cards).filter(([key,row])=>dueCard(row,now)&&byQuestion.has(key)&&within(byQuestion.get(key)))
    .sort(([a,x],[b,y])=>x.due.localeCompare(y.due)||(x.dueAt??0)-(y.dueAt??0)||a.localeCompare(b));
  if(due.length) add(step('review',due[0][0],reviewsMinutes));
  const sameDay=study.tasks.filter(row=>row.date===date&&!row.doneDate&&['Aula','Questões','Revisão'].includes(row.kind)).sort(byTime);
  if(!picked) {
    for(const task of sameDay) {
      if(task.kind==='Aula'&&index.has(task.lesson)&&!didLesson(study,progress,task.lesson)&&task.minutes+exerciseMinutes<=remaining) {
        const lesson=index.get(task.lesson).lesson;
        const note=curatedSkills.find(skill=>skill.lesson===task.lesson);
        add(step('theory',task.lesson,task.minutes,{skill:note?.id,task:task.id}));
        const related=questions.filter(question=>question.aula===lesson.key&&!assessment.seen.has(question.id));
        if(related[0]) add(step('practice',related[0].id,exerciseMinutes));
        return {steps:sessions,reason:'O primeiro bloco de aula de hoje cabe no tempo disponível.'};
      }
      const ids=[...new Set(task.questionIds??[])];
      if(!ids.length||!ids.every(id=>byQuestion.has(id))) continue;
      const unique=ids.filter(id=>!sessions.some(row=>row.content===id));
      if(!unique.length||unique.length*exerciseMinutes>remaining) continue;
      const complete=ids.length===unique.length&&task.kind==='Questões';
      for(const id of unique) add(step(task.kind==='Revisão'&&dueCard(study.cards[id],now)?'review':'practice',id,exerciseMinutes,{task:complete?task.id:undefined}));
      return {steps:sessions,reason:'Esta lista do cronograma de hoje cabe na sessão.'};
    }
  }
  const skills=(picked?.skills??curatedSkills.filter(skill=>!allowed.length||allowed.includes(skill.subject)))
    .map((skill,order)=>({skill,order,seen:assessment.states.get(skill.id)}))
    .sort((a,b)=>priority(b.seen)-priority(a.seen)||a.order-b.order);
  let curatedReason;
  for(const {skill,seen} of skills) {
    if(remaining<exerciseMinutes) break;
    let candidates=questions.filter(item=>belongs(item,skill,graph)&&!assessment.seen.has(item.id)&&!sessions.some(row=>row.content===item.id));
    if(!candidates.length) continue;
    const reason=seen?.recent<.55&&seen?.independent>=2?'Seus resultados recentes indicam que vale retomar esta habilidade.':
      picked?'A sequência prioriza habilidades da trilha que ainda têm questões inéditas.':'A sequência começa por um fundamento com questões inéditas.';
    const maximum=Math.max(1,candidates.length-1);
    if((!seen?.attempts||seen?.recent<.55)&&remaining>=theoryMinutes+exerciseMinutes) {
      add(step('theory',skill.lesson,theoryMinutes,{skill:skill.id}));
    }
    const families=new Set();
    candidates=candidates.filter(item=>{
      const family=familyOf(item);
      if(families.has(family)) return false;
      families.add(family);
      return true;
    });
    const eligible=candidates.slice(0,Math.min(3,maximum,Math.floor(remaining/exerciseMinutes)));
    for(const item of eligible) add(step('practice',item.id,exerciseMinutes,{skill:skill.id}));
    if(eligible.length) curatedReason??=reason;
  }
  if(curatedReason) return {steps:sessions,reason:curatedReason};
  if(!picked) {
    const actions=nextActions({graph,questions,study,assessment,metadataFor,date,minutes:budget,limit:graph.nodes.length});
    const next=actions.find(row=>byQuestion.has(row.question)&&!assessment.seen.has(row.question)&&!sessions.some(item=>item.content===row.question));
    if(next) {
      if(next.type==='theory'&&index.has(next.lesson)&&remaining>=theoryMinutes+exerciseMinutes) add(step('theory',next.lesson,theoryMinutes));
      add(step('practice',next.question,exerciseMinutes,{skill:graph.byQuestion.get(next.question)}));
      return {steps:sessions,reason:next.reason};
    }
  }
  return {steps:sessions,reason:sessions.length?'Há uma revisão disponível neste recorte.':'Sem questões inéditas neste recorte. Tente outro assunto ou volte às revisões quando vencerem.'};
}

function priority(row) {
  if(!row) return 2;
  if(row.independent>=2&&row.recent<.55) return 4-row.p;
  return 1-row.p;
}

export function novelReview({study,graph,questions,question,session,date,correct}) {
  const skill=graph.byQuestion.get(question.id);
  if(!skill) return {study,queued:null};
  const previous=Object.values(session.results??{}).map(row=>row.followup).find(row=>row&&graph.byQuestion.get(row.id)===skill);
  if(previous) {
    const prior=study.cards[previous.id];
    const tomorrow=addDays(date,1);
    if(!correct&&prior&&prior.due>tomorrow&&!prior.algorithm) {
      return {study:{...study,cards:{...study.cards,[previous.id]:{...prior,due:tomorrow,interval:1}}},queued:{id:previous.id,date:tomorrow}};
    }
    return {study,queued:null};
  }
  const used=new Set((study.attempts??[]).map(row=>row.question));
  const active=new Set(session.steps.map(item=>item.content));
  // Prefer a new formulation of the same skill. A distinct version of the same family is the fallback.
  const next=questions.filter(item=>item.id!==question.id&&!used.has(item.id)&&!study.answers[item.id]&&!study.cards[item.id]&&
    !active.has(item.id)&&graph.byQuestion.get(item.id)===skill).sort((a,b)=>
    Number(familyOf(a)===familyOf(question))-Number(familyOf(b)===familyOf(question))||a.id.localeCompare(b.id))[0];
  if(!next) return {study,queued:null};
  const scheduled=addDays(date,correct?3:1);
  const card={kind:'problem',due:scheduled,interval:correct?3:1,repetitions:0,lapses:0,ease:2.5,
    reason:'Questão inédita da mesma habilidade'};
  return {study:{...study,cards:{...study.cards,[next.id]:card}},queued:{id:next.id,date:scheduled}};
}

export function activeStep(session) {
  return session?.v===1&&!session.ended?session.steps[session.position]??null:null;
}

export function finishStep(study,session,item,{outcome,date,result}) {
  const results={...session.results,[stepKey(item)]:{outcome,...result}};
  const position=session.position+1;
  const tasks=!item.task?study.tasks:study.tasks.map(task=>{
    if(task.id!==item.task||task.doneDate||outcome!=='complete') return task;
    const all=session.steps.filter(row=>row.task===task.id);
    if(item.kind==='theory'&&task.lesson!==item.content) return task;
    if(item.kind==='practice'&&new Set(task.questionIds??[]).size!==all.length) return task;
    if(item.kind==='practice'&&all.some(row=>!task.questionIds?.includes(row.content))) return task;
    if(!all.every(row=>results[stepKey(row)]?.outcome==='complete')) return task;
    return {...task,doneDate:date};
  });
  return {...study,tasks,guidedSession:{...session,results,position,paused:false,ended:position>=session.steps.length}};
}
