import { rankModules } from './intelligence/planning/bridge.mjs';
import { catalogIndex, metadata, recommend } from './learning.mjs';
import { addDays, monday } from './study.mjs';

export const dayNames = ['Segunda','Terça','Quarta','Quinta','Sexta','Sábado','Domingo'];

export function studyTime(minutes) {
  const hours=Math.floor(minutes/60);
  const remainder=minutes%60;
  return hours ? hours+' h'+(remainder?' '+remainder+' min':'') : remainder+' min';
}

export function timeInput(minutes) {
  const hours=Math.floor(minutes/60);
  return minutes%60 ? hours+':'+String(minutes%60).padStart(2,'0') : String(hours);
}

export function readStudyTime(value, limit) {
  const input=String(value??'').trim().toLowerCase();
  if (!input) return 0;
  const clock=/^(\d{1,2}):([0-5]\d)$/.exec(input);
  const units=/^(?:(\d{1,2})\s*h\s*(?:(\d{1,2})\s*(?:min)?)?|(\d{1,4})\s*min)$/.exec(input);
  let minutes;
  if (clock) minutes=Number(clock[1])*60+Number(clock[2]);
  else if (units) minutes=Number(units[1]??0)*60+Number(units[2]??units[3]??0);
  else if (/^\d{1,2}(?:[.,]\d{1,3})?$/.test(input)) minutes=Math.round(Number(input.replace(',','.'))*60);
  if (!Number.isInteger(minutes) || minutes<0 || minutes>limit) throw Error('Use horas (3,5) ou horas e minutos (3:30), até '+studyTime(limit)+'.');
  return minutes;
}

function proportional(total, caps) {
  const capacity=caps.reduce((sum,value)=>sum+value,0);
  if (!capacity) return caps.map(()=>0);
  const goal=Math.min(total,capacity);
  const exact=caps.map(cap=>goal*cap/capacity);
  const shares=exact.map(Math.floor);
  const missed=goal-shares.reduce((sum,value)=>sum+value,0);
  const order=exact.map((value,i)=>({i,rest:value-shares[i]})).sort((a,b)=>b.rest-a.rest);
  for (const {i} of order.slice(0,missed)) shares[i]++;
  return shares;
}

export function distributeGoal(weekly, enabled) {
  return proportional(weekly,enabled.map(on=>on?720:0));
}

export function weekRange(date) {
  const start=monday(date);
  return Array.from({length:7},(_,i)=>addDays(start,i));
}

export function weekCapacity(tasks, preferences, week, today) {
  const dates=weekRange(week);
  const existing=tasks.filter(task=>dates.includes(task.date) && (task.date<today || !task.generated || task.doneDate));
  const booked=dates.map(date=>existing.filter(task=>task.date===date).reduce((sum,task)=>sum+task.minutes,0));
  const caps=dates.map((day,i)=>day<today?0:Math.max(0,(preferences.minutes[i]??0)-booked[i]));
  const goal=preferences.weekly || preferences.minutes.reduce((sum,value)=>sum+value,0);
  const already=booked.reduce((sum,value)=>sum+value,0);
  const available=caps.reduce((sum,value)=>sum+value,0);
  const budget=proportional(Math.max(0,goal-already),caps);
  // A study block has a five-minute minimum. Shift tiny allocations to days with room.
  let loose=0;
  for(let i=0;i<budget.length;i++) {
    if(budget[i]>0 && budget[i]<5) { loose+=budget[i]; budget[i]=0; }
  }
  for(let i=0;i<budget.length && loose;i++) {
    const extra=Math.min(loose,caps[i]-budget[i]);
    if (budget[i] || extra>=5) { budget[i]+=extra; loose-=extra; }
  }
  return {dates, goal, available, already, budget, shortfall:Math.max(0,goal-already-available)};
}

function lessonMinutes(lesson) {
  if(lesson.private&&lesson.durationSeconds>0) return Math.max(5,Math.ceil(lesson.durationSeconds/60));
  const duration=String(lesson.duration);
  const hours=Number(duration.match(/(\d+)\s*h/i)?.[1]??0);
  const minutes=Number(duration.match(/(\d+)\s*min/i)?.[1]??0);
  const listed=hours*60+minutes;
  return listed<=1?25:Math.max(10,listed+5);
}

function lessonStage(lesson) {
  const title=lesson.title;
  if (/^apresentaç|^introdução ao curso/i.test(title)) return 4;
  if (/aprofundamento/i.test(title)) return 3;
  if (/continuação|exercícios|questão$/i.test(title)) return 2;
  if (/\bMRU\b|aritmética|grandezas|conceitos|fundamentos/i.test(title)) return 0;
  return 1;
}

export function buildWeeklyPlan({study, progress, groups, questions, week, date, id, moveOverdue=false}) {
  const preferences=study.preferences;
  const daysToExam=preferences.examDate?(Date.parse(preferences.examDate)-Date.parse(date))/86400000:Infinity;
  const examPrep=daysToExam>=0&&daysToExam<=21;
  const {dates,goal,budget,already}=weekCapacity(study.tasks,preferences,week,date);
  const tasks=study.tasks.filter(task=>!dates.includes(task.date) || task.date<date || !task.generated || task.doneDate);
  const carried=new Set();
  let carriedMinutes=0;
  if (moveOverdue) {
    const waiting=tasks.filter(task=>task.date<date && task.date<dates[0] && !task.doneDate && !task.fixed && task.kind!=='Compromisso').sort((a,b)=>a.date.localeCompare(b.date));
    for (const task of waiting) {
      const slot=budget.findIndex(minutes=>minutes>=task.minutes);
      if (slot<0) continue;
      carried.add(task.id);
      carriedMinutes+=task.minutes;
      budget[slot]-=task.minutes;
      tasks[tasks.indexOf(task)]={...task,date:dates[slot],generated:false};
    }
  }
  const index=catalogIndex(groups);
  const questionByGroup=new Map();
  const questionById=new Map(questions.map(question=>[question.id,question]));
  for (const question of questions) {
    const group=index.get(question.aula)?.group;
    if (!group) continue;
    if (!questionByGroup.has(group.id)) questionByGroup.set(group.id,[]);
    questionByGroup.get(group.id).push(question);
  }
  const ranked=new Map();
  const rankedByEngine=preferences.startTimes?rankModules({groups,questions,study,date,metadataFor:question=>metadata(question,index)}):[];
  for (const item of [...rankedByEngine,...recommend(groups,questions,study,date)]) {
    if (!ranked.has(item.group.id)) ranked.set(item.group.id,item);
  }
  const personal=groups.filter(group=>group.private);
  for(const group of personal) {
    const seen=new Set(group.items.flatMap(lesson=>lesson.lessonRefs??[]));
    const linked=questions.filter(question=>seen.has(question.aula));
    questionByGroup.set(group.id,linked);
    ranked.set(group.id,{group,level:2,reason:'Aula aprovada na biblioteca privada, com duração medida.'});
  }
  const subjects=[...new Set(groups.filter(group=>questionByGroup.has(group.id)).map(group=>group.section))];
  const weighted=subjects.filter(subject=>preferences.priorities?.includes(subject) ||
    (['ITA','IME','ITA / IME'].includes(preferences.goal)&&['Matemática','Física'].includes(subject)));
  const tracks=preferences.startTimes?[...subjects,...weighted]:subjects;
  const modules=tracks.map(subject=>[...ranked.values()].filter(item=>item.group.section===subject)
    .sort((a,b)=>Number(b.group.id===study.privateCourse)-Number(a.group.id===study.privateCourse)));
  const cursors=tracks.map(()=>0);
  const upcoming=tasks.filter(task=>task.date>=date);
  const usedLessons=new Set(upcoming.filter(task=>task.lesson && task.kind==='Aula').map(task=>task.lesson));
  const usedQuestions=new Set(upcoming.flatMap(task=>task.questionIds??[]));
  const due=Object.entries(study.cards??{}).filter(([key,card])=>card.due<=date && questionById.has(key))
    .sort((a,b)=>a[1].due.localeCompare(b[1].due)).map(([key])=>key).filter(key=>!usedQuestions.has(key));
  const result=[];
  let track=0;
  const add=(day,kind,minutes,title,fields)=> {
    const row={id:id(),date:day,kind,minutes,title:title.slice(0,120),doneDate:null,generated:true,...fields};
    result.push(row);
    return row;
  };
  const practice=(day,minutes,item,lesson)=>{
    const {group}=item;
    const level=Math.min(6,(preferences.subjectLevels?.[group.section]??item.level)+(examPrep?1:0));
    const order=[...(questionByGroup.get(group.id)??[])].filter(question=>!usedQuestions.has(question.id)).sort((a,b)=>
      Number(b.aula===lesson?.key)-Number(a.aula===lesson?.key) ||
      Number(b.id===item.question)-Number(a.id===item.question) ||
      Number(Boolean(study.answers[a.id]))-Number(Boolean(study.answers[b.id])) ||
      Math.abs(metadata(a,index).level-level)-Math.abs(metadata(b,index).level-level));
    const count=Math.max(1,Math.min(16,Math.floor(minutes/(level>=4?6:4))));
    const chosen=order.slice(0,count);
    if (!chosen.length) return false;
    const questionIds=chosen.map(question=>question.id);
    for (const key of questionIds) usedQuestions.add(key);
    const exact=lesson && chosen.every(question=>question.aula===lesson.key);
    add(day,'Questões',minutes,exact?lesson.title:group.title,{group:group.id,questionIds,reason:item.reason});
    return true;
  };
  for (const [i,day] of dates.entries()) {
    let minutes=budget[i];
    const dayStart=result.length;
    if (due.length && minutes>=5) {
      const length=Math.min(minutes,25,Math.max(5,due.length*4));
      const questionIds=due.splice(0,Math.max(1,Math.floor(length/4)));
      for(const key of questionIds) usedQuestions.add(key);
      add(day,'Revisão',length,'Questões do caderno de erros',{questionIds,reason:'Estas questões estão na fila de revisão e cabem no tempo disponível.'});
      minutes-=length;
    }
    let emptyTracks=0;
    while (minutes>=5 && emptyTracks<tracks.length) {
      const slot=track++%tracks.length;
      const list=modules[slot];
      let placed=false;
      for (let j=0;j<list.length && !placed;j++) {
        const position=(cursors[slot]+j)%list.length;
        const item=list[position];
        const {group}=item;
        const lessons=group.items.filter(row=>!progress[row.key] && !study.completed[row.key] && !usedLessons.has(row.key));
        const lesson=group.private?lessons[0]:lessons.sort((a,b)=>lessonStage(a)-lessonStage(b))[0];
        if (lesson && lessonMinutes(lesson)<=minutes && (!examPrep||lessonStage(lesson)<3)) {
          const time=lessonMinutes(lesson);
          usedLessons.add(lesson.key);
          add(day,'Aula',time,lesson.title,{group:group.id,lesson:lesson.key,reason:item.reason});
          minutes-=time;
          placed=true;
        }
        if (minutes>=5&&(!group.private||placed)) {
          const time=Math.min(minutes,preferences.blockMinutes??(minutes>=45?35:minutes));
          if (practice(day,time,item,lesson??group.items.find(row=>row.key===item.lesson))) {
            minutes-=time;
            placed=true;
          }
        }
        if (placed) cursors[slot]=(position+1)%list.length;
      }
      emptyTracks=placed?0:emptyTracks+1;
    }
    if (minutes>0 && minutes<5 && result.length>dayStart) result.at(-1).minutes+=minutes;
  }
  const total=already+carriedMinutes+result.reduce((sum,row)=>sum+row.minutes,0);
  return {tasks:[...tasks,...result], blocks:result, carried:carried.size, total, goal};
}
