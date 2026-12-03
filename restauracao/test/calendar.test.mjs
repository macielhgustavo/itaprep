import test from 'node:test';
import assert from 'node:assert/strict';
import { agendaHistory, checkPlacement, findOpening, overlapping, plannerOptions, restoreAgenda, schedulePlan } from '../calendar.mjs';
import { emptyStudy } from '../study.mjs';
import { readStudyExport } from '../portable.mjs';

const week='2026-12-07';
const t=(id,start,minutes,fields={})=>({id,start,minutes,date:week,title:id,kind:'Estudo livre',...fields});
const preferences=plannerOptions({subjects:['Matemática'],startTimes:[480,510,480,480,480,480,480],blockMinutes:35},
  {goal:'ITA',weekly:300,minutes:[180,120,0,0,0,0,0]});

test('calendar accepts neighboring blocks and rejects overlap and out-of-window moves',()=>{
  const existing=t('a',480,30);
  assert.equal(overlapping(existing,t('b',510,30)),false);
  assert.throws(()=>checkPlacement(t('b',500,15),[existing],preferences),/Conflito/);
  assert.throws(()=>checkPlacement(t('b',650,25),[existing],preferences),/disponibilidade/);
  assert.doesNotThrow(()=>checkPlacement(t('b',650,25,{fixed:true}),[existing],preferences));
  assert.deepEqual(findOpening([existing,t('c',545,80)],preferences,week,35,week),{date:week,start:510});
  assert.equal(findOpening([existing,t('c',510,150)],preferences,week,5,week),null);
});

test('agenda history restores tasks and prior availability in both directions',()=>{
  const before={...emptyStudy(),tasks:[t('a',480,30)],preferences:null};
  const next={...before,tasks:[t('b',510,30)],preferences,agendaHistory:agendaHistory(before)};
  const back=restoreAgenda(next,'undo');
  assert.deepEqual(back.tasks,before.tasks);
  assert.equal(back.preferences,null);
  const again=restoreAgenda(back,'redo');
  assert.deepEqual(again.tasks,next.tasks);
  assert.deepEqual(again.preferences,preferences);
});

test('automatic and adjusted schedules reserve fixed blocks and generate valid catalog links',()=>{
  const group={id:'mod',section:'Matemática',title:'Funções',items:Array.from({length:8},(_,i)=>({key:'l'+i,title:'Funções '+i,duration:'20 min'}))};
  const questions=Array.from({length:90},(_,i)=>({id:'q'+i,aula:group.items[i%8].key,alternativas:['1','2'],gabarito:0,nivel:2}));
  const locked=t('agenda',525,25,{kind:'Compromisso',fixed:true});
  const study={...emptyStudy(),preferences,tasks:[locked]};
  let n=0;
  const plan=schedulePlan({study,progress:{},groups:[group],questions,week,date:'2026-12-03',id:()=>String(++n)});
  assert.ok(plan.blocks.some(row=>row.kind==='Intervalo'));
  assert.ok(plan.blocks.some(row=>row.lesson&&group.items.some(item=>item.key===row.lesson)));
  assert.ok(plan.blocks.some(row=>row.questionIds?.length));
  for(const row of plan.blocks) assert.doesNotThrow(()=>checkPlacement(row,plan.tasks,preferences));
  assert.deepEqual(plan.tasks.find(row=>row.id===locked.id),locked);
  assert.ok(!plan.tasks.some(row=>row.date>'2026-12-08'));
  const updated=schedulePlan({study:{...study,tasks:plan.tasks},progress:{},groups:[group],questions,week,date:week,now:580,reorganize:true,id:()=>String(++n)});
  assert.deepEqual(updated.tasks.find(row=>row.id===locked.id),locked);
  assert.ok(updated.blocks.filter(row=>row.date===week).every(row=>row.start>=580));
  assert.ok(updated.backlog>=0);
});

test('portable progress preserves timed activities and study preferences',()=>{
  const before={...emptyStudy(),preferences,tasks:[t('fixed',620,25,{fixed:true,note:'retomar',actualMinutes:10})]};
  const {study}=readStudyExport({format:'bbf.study',version:1,study:before});
  assert.deepEqual(study.preferences,preferences);
  assert.equal(study.tasks[0].start,620);
  assert.equal(study.tasks[0].fixed,true);
  assert.equal(study.tasks[0].actualMinutes,10);
});
