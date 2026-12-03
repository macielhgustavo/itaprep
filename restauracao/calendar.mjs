import { buildWeeklyPlan, weekRange } from './planner.mjs';
import { addDays, monday } from './study.mjs';

export const clock=value=>String(Math.floor(value/60)).padStart(2,'0')+':'+String(value%60).padStart(2,'0');
export const fromClock=value=>/^([01]\d|2[0-3]):[0-5]\d$/.test(value??'')?Number(value.slice(0,2))*60+Number(value.slice(3)):null;
export const timeZone='America/Sao_Paulo';
export const liveMinute=(date=new Date())=>fromClock(new Intl.DateTimeFormat('en-GB',{timeZone,hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(date));
export const isStudy=task=>task.kind!=='Intervalo';
export const isTimed=task=>Number.isInteger(task.start);
export const byTime=(a,b)=>a.date.localeCompare(b.date)||(a.start??1500)-(b.start??1500);
export const overlapping=(a,b)=>a.date===b.date&&a.id!==b.id&&isTimed(a)&&isTimed(b)&&a.start<b.start+b.minutes&&b.start<a.start+a.minutes;

export function bounds(preferences,date) {
  const day=weekRange(date).indexOf(date);
  const start=preferences?.startTimes?.[day]??480;
  const duration=preferences?.minutes?.[day]??0;
  return {start,end:Math.min(1440,start+duration)};
}

export function checkPlacement(task, tasks, preferences) {
  if (!isTimed(task)) return;
  if (task.start<0||task.start+task.minutes>1440) throw Error('O bloco precisa caber no mesmo dia.');
  const conflict=tasks.find(row=>overlapping(row,task));
  if (conflict) throw Error('Conflito com '+conflict.title+' ('+clock(conflict.start)+').');
  if (preferences?.startTimes && !task.fixed) {
    const {start,end}=bounds(preferences,task.date);
    if(task.start<start || task.start+task.minutes>end) throw Error('O bloco está fora da disponibilidade do dia. Ajuste o horário ou marque como compromisso fixo.');
  }
}

export function findOpening(tasks, preferences, from, minutes, until=addDays(from,6), minStart=0) {
  for(let date=from;date<=until;date=addDays(date,1)) {
    const window=preferences?.startTimes?bounds(preferences,date):{start:480,end:1320};
    let start=Math.max(window.start,date===from?minStart:0);
    const occupied=tasks.filter(task=>task.date===date&&isTimed(task)).sort(byTime);
    for(const item of occupied) {
      if(start+minutes<=Math.min(item.start,window.end)) return {date,start};
      start=Math.max(start,item.start+item.minutes);
    }
    if(start+minutes<=window.end) return {date,start};
  }
  return null;
}

export function schedulePlan({study, progress, groups, questions, week, date, id, reorganize=false, now=0}) {
  const preferences=study.preferences;
  const dates=weekRange(week);
  const extraProgress={...progress,...Object.fromEntries((preferences.known??[]).map(key=>[key,true]))};
  const permitted=groups.filter(group=>!preferences.subjects?.length||preferences.subjects.includes(group.section));
  const oldTasks=study.tasks;
  let kept=oldTasks.filter(task=>!dates.includes(task.date)||task.doneDate||task.fixed||!task.generated||task.date<date);
  const pending=reorganize?oldTasks.filter(task=>dates.includes(task.date)&&task.generated&&!task.doneDate&&!task.fixed&&isStudy(task)):[];
  if(reorganize) {
    const ids=new Set(pending.map(task=>task.id));
    kept=kept.filter(task=>!ids.has(task.id));
  }
  const target=preferences.weekly||preferences.minutes.reduce((a,b)=>a+b,0);
  const existing=kept.filter(task=>dates.includes(task.date)&&isStudy(task)).reduce((sum,task)=>sum+task.minutes,0);
  let budget=Math.max(0,target-existing);
  const timed=[];
  const candidates=[...pending].sort(byTime);
  const fit=(task,day,minStart)=>{
    if(task.minutes>budget) return false;
    const slot=findOpening([...kept,...timed],preferences,day,task.minutes,day,minStart);
    if(!slot) return false;
    timed.push({...task,...slot});
    budget-=task.minutes;
    return true;
  };
  // Preserve the prior picker and pass its free study budget after pauses.
  const pendingQuestions=new Set(pending.flatMap(task=>task.questionIds??[]));
  const pendingLessons=Object.fromEntries(pending.filter(task=>task.lesson).map(task=>[task.lesson,true]));
  const raw=buildWeeklyPlan({study:{...study,tasks:kept,preferences},
    progress:{...extraProgress,...pendingLessons},groups:permitted,questions:questions.filter(question=>!pendingQuestions.has(question.id)),week,date,id});
  const breakEvery=(preferences.blockMinutes??45)*2;
  for(const day of dates) {
    if(day<date||day> (preferences.examDate||'9999-12-31')) continue;
    const {start,end}=bounds(preferences,day);
    let cursor=Math.max(start,day===date?now:0);
    let continuous=0;
    const available=candidates.filter(task=>task.date<=day).concat(raw.blocks.filter(task=>task.date===day));
    for(let task of available) {
      const pendingIndex=candidates.findIndex(row=>row.id===task.id);
      if(pendingIndex<0&&task.kind==='Questões'&&task.minutes>(preferences.blockMinutes??45)) {
        const minutes=preferences.blockMinutes??45;
        task={...task,minutes,questionIds:task.questionIds.slice(0,Math.max(1,Math.floor(task.questionIds.length*minutes/task.minutes)))};
      }
      if(cursor>=end||!budget) break;
      if(continuous>=breakEvery && budget>=5 && cursor+10+task.minutes<=end) {
        const pause=findOpening([...kept,...timed],preferences,day,10,day,cursor);
        if(pause) {
          const following=findOpening([...kept,...timed,{id:'interval-check',...pause,minutes:10}],preferences,day,task.minutes,day,pause.start+10);
          if(following) {
            timed.push({id:id(),...pause,minutes:10,kind:'Intervalo',title:'Intervalo',generated:true,doneDate:null});
            cursor=pause.start+10;
            continuous=0;
          }
        }
      }
      if(!fit(task,day,cursor)) {
        const remaining=Math.min(budget,end-cursor);
        if(pendingIndex>=0||task.kind!=='Questões'||remaining<5||remaining>=task.minutes) continue;
        const count=Math.max(1,Math.floor(task.questionIds.length*remaining/task.minutes));
        task={...task,minutes:remaining,questionIds:task.questionIds.slice(0,count)};
        if(!fit(task,day,cursor)) continue;
      }
      if(pendingIndex>=0) candidates.splice(pendingIndex,1);
      cursor=timed.at(-1).start+timed.at(-1).minutes;
      continuous+=task.minutes;
    }
  }
  // Unfitted pending blocks remain visible without claiming a slot.
  const backlog=candidates.map(task=>({...task,start:undefined}));
  const actual=timed.filter(isStudy).reduce((sum,task)=>sum+task.minutes,0);
  const paused=timed.filter(task=>!isStudy(task)).reduce((sum,task)=>sum+task.minutes,0);
  return {tasks:[...kept,...timed,...backlog].sort(byTime),blocks:timed,goal:target,total:existing+actual,paused,backlog:backlog.length};
}

export function agendaHistory(study,max=18) {
  return {past:[...(study.agendaHistory?.past??[]),{tasks:study.tasks,preferences:study.preferences}].slice(-max),future:[]};
}

export function restoreAgenda(study,direction) {
  const ledger=study.agendaHistory??{};
  const past=ledger.past??[];
  const future=ledger.future??[];
  const queue=direction==='undo'?past:future;
  if(!queue.length) return study;
  const previous=queue.at(-1);
  const current={tasks:study.tasks,preferences:study.preferences};
  return {...study,...previous,agendaHistory:direction==='undo'
    ?{past:past.slice(0,-1),future:[...future,current]}
    :{past:[...past,current],future:future.slice(0,-1)}};
}

export { monday };

export function plannerOptions(input,base={}) {
  const subjects=Array.isArray(input.subjects)?[...new Set(input.subjects.filter(item=>typeof item==='string'&&item.length<=80))].slice(0,20):[];
  const startTimes=Array.from({length:7},(_,i)=>Number.isInteger(input.startTimes?.[i])&&input.startTimes[i]>=0&&input.startTimes[i]<1440?input.startTimes[i]:480);
  const mins=base.minutes??input.minutes??[];
  if(startTimes.some((start,i)=>start+(mins[i]??0)>1440)) throw Error('A disponibilidade precisa terminar até meia-noite.');
  return {...base,subjects,startTimes,
    blockMinutes:[25,35,45,60,75].includes(input.blockMinutes)?input.blockMinutes:45,
    customGoal:typeof input.customGoal==='string'?input.customGoal.trim().slice(0,100):'',
    examDate:typeof input.examDate==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(input.examDate)&&Number.isFinite(Date.parse(input.examDate))?input.examDate:'',
    priorities:subjects.filter(subject=>input.priorities?.includes(subject)),
    subjectLevels:Object.fromEntries(subjects.map(subject=>[subject,[1,3,5].includes(input.subjectLevels?.[subject])?input.subjectLevels[subject]:1])),
    known:Array.isArray(input.known)?[...new Set(input.known.filter(key=>typeof key==='string'&&key.length<=120))].slice(0,1000):[],
  };
}
