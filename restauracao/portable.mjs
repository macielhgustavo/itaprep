import { families as curriculumFamilies } from './intelligence/curriculum/practice.mjs';
import { mergeEvents } from './intelligence/persistence/events.mjs';
import { isFsrsCard, validRetention } from './intelligence/memory/fsrs.mjs';
import { objectiveOf } from './intelligence/assessment/objectives.mjs';
import { generate } from './intelligence/assessment/templates.mjs';
import { emptyStudy, validateTask } from './study.mjs';
import { plannerOptions } from './calendar.mjs';
import { validatePreferences } from './learning.mjs';

const keyOk = value => typeof value === 'string' && /^[a-z0-9][a-z0-9:_-]{0,119}$/i.test(value) && !['constructor','prototype'].includes(value.toLowerCase());
const isObject = value => value && typeof value === 'object' && !Array.isArray(value);
const dateOk = value => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) &&
  Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0,10)===value;
const integer = (value,min,max) => Number.isInteger(value) && value >= min && value <= max;
const pairs = (source,validate) => Object.fromEntries(Object.entries(isObject(source)?source:{}).filter(([key,value])=>keyOk(key)&&validate(value)));
const values = (source,validate) => (Array.isArray(source)?source:[]).filter(validate);
const text = (value,max) => typeof value === 'string' && value.length <= max;
const attempt = row => isObject(row) && dateOk(row.date) && integer(row.choice,0,5) && typeof row.correct==='boolean' &&
  (row.seconds==null||integer(row.seconds,0,3600));

function guidedBackup(value) {
  if(value?.v!==1||!keyOk(value.id)||!text(value.reason,500)||!integer(value.updatedAt,0,8640000000000000)||
    !Array.isArray(value.steps)||!integer(value.steps.length,1,40)||!integer(value.position,0,value.steps.length)||
    (!value.ended&&value.position>=value.steps.length)) return null;
  const steps=value.steps.map(item=>isObject(item)&&['theory','practice','review'].includes(item.kind)&&keyOk(item.content)&&integer(item.minutes,1,60)?
    {kind:item.kind,content:item.content,minutes:item.minutes,skill:keyOk(item.skill)?item.skill:undefined,task:keyOk(item.task)?item.task:undefined}:null);
  if(steps.some(item=>!item)||steps.reduce((sum,item)=>sum+item.minutes,0)>60) return null;
  const results={};
  for(const item of steps) {
    const key=item.kind+':'+item.content;
    const row=value.results?.[key];
    if(!isObject(row)) continue;
    results[key]={
      outcome:['complete','skip'].includes(row.outcome)?row.outcome:undefined,
      choice:integer(row.choice,0,5)?row.choice:undefined,
      correct:typeof row.correct==='boolean'?row.correct:undefined,
      followup:keyOk(row.followup?.id)&&dateOk(row.followup?.date)?{id:row.followup.id,date:row.followup.date}:null,
    };
  }
  return {v:1,id:value.id,reason:value.reason,updatedAt:value.updatedAt,steps,results,position:value.position,paused:value.paused===true,ended:value.ended===true};
}

export function readStudyExport(value) {
  if (value?.format !== 'bbf.study' || value.version !== 1 || !isObject(value.study)) throw Error('Escolha um arquivo de progresso exportado pelo BBF.');
  const study=emptyStudy();
  const input=value.study;
  study.tasks=values(input.tasks,task=>isObject(task) && keyOk(task.id) && (!task.doneDate||dateOk(task.doneDate))).map(task=>({
    ...validateTask(task), id:task.id, doneDate:task.doneDate || null, generated:task.generated===true,
    start:integer(task.start,0,1439)&&task.start+Number(task.minutes)<=1440?task.start:undefined,
    fixed:task.fixed===true, actualMinutes:integer(task.actualMinutes,0,720)?task.actualMinutes:undefined,
    reason:text(task.reason,500)?task.reason:undefined, note:text(task.note,2000)?task.note:undefined, subject:text(task.subject,80)?task.subject:undefined,
    lesson:keyOk(task.lesson)?task.lesson:undefined, group:keyOk(task.group)?task.group:undefined,
    questionIds:Array.isArray(task.questionIds)?[...new Set(task.questionIds.filter(id=>text(id,120)&&id.trim()))].slice(0,16):undefined,
  }));
  study.completed=pairs(input.completed,row=>isObject(row)&&dateOk(row.date)&&text(row.title,500));
  study.reviews=pairs(input.reviews,dateOk);
  study.answers=pairs(input.answers,attempt);
  study.attempts=values(input.attempts,row=>attempt(row)&&keyOk(row.question)&&(row.id==null||keyOk(row.id)));
  study.favorites=pairs(input.favorites,row=>row===true);
  study.cards=pairs(input.cards,row=>isObject(row)&&dateOk(row.due)&&integer(row.interval,1,365)&&integer(row.repetitions,0,10000)&&integer(row.lapses,0,10000)&&row.ease>=1.3&&row.ease<=3.2);
  study.playback=pairs(input.playback,row=>isObject(row)&&typeof row.updated==='number'&&Number.isFinite(row.updated)&&typeof row.seconds==='number'&&row.seconds>=0);
  study.exams=values(input.exams,row=>isObject(row)&&keyOk(row.id)&&dateOk(row.date)&&Array.isArray(row.ids)&&row.ids.length>=1&&row.ids.length<=50&&row.ids.every(keyOk)&&isObject(row.picks)&&Object.values(row.picks).every(pick=>integer(pick,0,5))&&integer(row.seconds,0,10800));
  const families=new Set(curriculumFamilies.map(item=>item.id));
  study.curriculumCards=Object.fromEntries(Object.entries(pairs(input.curriculumCards,card=>
    isObject(card)&&dateOk(card.due)&&integer(card.interval,1,365)&&integer(card.repetitions,0,10000)&&integer(card.lapses,0,10000)&&
    integer(card.seed,0,0xffffffff)&&(!card.algorithm||isFsrsCard(card)))).filter(([key])=>families.has(key)));
  for(const card of Object.values(study.cards)) {
    if (card.algorithm && !isFsrsCard(card)) { delete card.algorithm; delete card.fsrs; delete card.dueAt; }
  }
  if (input.preferences && Array.isArray(input.preferences.minutes)) {
    const base=validatePreferences({...Object.fromEntries(input.preferences.minutes.map((value,i)=>['minutes'+i,value])),goal:input.preferences.goal,weekly:input.preferences.weekly});
    study.preferences=Array.isArray(input.preferences.startTimes)?plannerOptions(input.preferences,base):base;
  }
  study.drafts=pairs(input.drafts,value=>text(value,3000));
  study.privateCourse=keyOk(input.privateCourse)?input.privateCourse:null;
  study.lessonNotes=pairs(input.lessonNotes,row=>isObject(row)&&text(row.text,3000)&&Array.isArray(row.markers)&&row.markers.length<=100&&
    row.markers.every(value=>integer(value,0,10000000)));
  study.doubts=pairs(input.doubts,value=>value===true);
  study.events=mergeEvents(input.events);
  study.guidedSession=guidedBackup(input.guidedSession);
  study.retention=validRetention(input.retention);
  study.engineGoal=input.engineGoal?objectiveOf(input.engineGoal).id:null;
  study.memoryItems=pairs(input.memoryItems,row=>{
    if(!isObject(row)||!text(row.front,2000)||!text(row.back,2200)) return false;
    if(['fact','formula','concept'].includes(row.kind)) return true;
    if(row.kind!=='problem'||!Number.isSafeInteger(row.seed)||!keyOk(row.template)) return false;
    try { return Boolean(generate(row.template,row.seed)); } catch { return false; }
  });
  return {study,progress:pairs(value.progress,flag=>flag===true)};
}

const mergeRows = (imported,current,key) => [...new Map([...imported,...current].map(value=>[key(value),value])).values()];

function mergeCards(imported,current) {
  const merged={...imported,...current};
  for(const [id,card] of Object.entries(imported)) {
    const local=current[id];
    if(!local) continue;
    const newer=card.fsrs?.last_review??Date.parse(card.last??'1990-01-01');
    const older=local.fsrs?.last_review??Date.parse(local.last??'1990-01-01');
    if(newer>older) merged[id]=card;
  }
  return merged;
}

export function mergeStudyExport(current,progress,incoming) {
  const imported=incoming.study;
  const playback={...imported.playback};
  for (const [key,row] of Object.entries(current.playback)) {
    if (!playback[key] || playback[key].updated<=row.updated) playback[key]=row;
  }
  return {progress:{...incoming.progress,...progress},study:{
    ...current, tasks:mergeRows(imported.tasks,current.tasks,row=>row.id),
    completed:{...imported.completed,...current.completed}, reviews:{...imported.reviews,...current.reviews},
    answers:{...imported.answers,...current.answers},
    cards:mergeCards(imported.cards,current.cards), playback, favorites:{...imported.favorites,...current.favorites},
    attempts:mergeRows(imported.attempts,current.attempts,row=>row.id??[row.question,row.date,row.choice].join(':')),
    privateCourse:current.privateCourse??imported.privateCourse,
    lessonNotes:{...imported.lessonNotes,...current.lessonNotes},
    drafts:{...imported.drafts,...current.drafts}, doubts:{...imported.doubts,...current.doubts},
    curriculumCards:mergeCards(imported.curriculumCards,current.curriculumCards??{}),
    guidedSession:(imported.guidedSession?.updatedAt??0)>(current.guidedSession?.updatedAt??0)?imported.guidedSession:current.guidedSession,
    events:mergeEvents(imported.events,current.events), memoryItems:{...imported.memoryItems,...current.memoryItems},
    retention:current.retention!==.9?current.retention:imported.retention, engineGoal:current.engineGoal??imported.engineGoal,
    exams:mergeRows(imported.exams,current.exams,row=>row.id), preferences:current.preferences??imported.preferences,
  }};
}
