import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { loadPublished } from '../acervo.mjs';
import { byTime, bounds, overlapping, schedulePlan } from '../calendar.mjs';
import { catalogIndex, metadata, registerAttempt } from '../learning.mjs';
import { readStudyExport } from '../portable.mjs';
import { emptyStudy, addDays } from '../study.mjs';
import { createEngine } from '../intelligence/core/engine.mjs';
import { activeStep, finishStep, guidedPlan, novelReview, stepKey } from '../intelligence/guided/session.mjs';
import { curatedBindings, guidedQuestions, trails } from '../intelligence/guided/trails.mjs';

const date='2026-12-07';
const now=Date.parse(date+'T12:00:00Z');
const originalFetch=globalThis.fetch;
let baseline;
try {
  globalThis.fetch=async url=>({ok:true,json:async()=>JSON.parse(await readFile(url,'utf8'))});
  baseline=await loadPublished();
} catch(error) {
  if(error.code!=='ENOENT') throw error;
} finally { globalThis.fetch=originalFetch; }
function fixture(study=emptyStudy()) {
  const {data,questions}=baseline;
  const index=catalogIndex(data.groups);
  return {index,questions,groups:data.groups,study,progress:{},date,now,...createEngine({groups:data.groups,questions,study,now,metadataFor:q=>metadata(q,index)})};
}
const planOf=(study,settings)=>guidedPlan({...fixture(study),budget:15,trail:'funcoes',...settings});
const plannedIds=plan=>plan.steps.filter(item=>item.kind!=='theory').map(item=>item.content);

test('eight original items have correct answer keys, unique choices and effective micro-skill mapping',{skip:!baseline},()=>{
  const {questions,graph}=fixture();
  const expected=['35','750 g','R$ 22','V(t)=160−12t','18 km/h','30 km/h','2 mol','A água, com o dobro'];
  assert.deepEqual(guidedQuestions.map(q=>q.alternativas[q.gabarito]),expected);
  assert.equal(trails.flatMap(trail=>trail.skills).length,9);
  assert.equal(curatedBindings.size,24);
  for(const [id,skill] of curatedBindings) {
    assert.ok(questions.find(q=>q.id===id));
    assert.equal(graph.byQuestion.get(id),skill);
  }
});

test('guided sequence is deterministic, budget-limited and opens only library content',{skip:!baseline},()=>{
  for(const {id} of trails) for(const budget of [15,25,40,60]) {
    const ctx=fixture();
    const plan=planOf(ctx.study,{trail:id,budget});
    assert.deepEqual(plan,planOf(ctx.study,{trail:id,budget}));
    assert.ok(plan.steps.reduce((sum,item)=>sum+item.minutes,0)<=budget);
    assert.ok(plan.steps.some(item=>item.kind==='theory'));
    assert.ok(plannedIds(plan).every(id=>ctx.questions.some(q=>q.id===id)));
  }
});

test('a guided mistake schedules a reserved, unseen item for tomorrow',{skip:!baseline},()=>{
  const ctx=fixture();
  const session=planOf(ctx.study,{});
  const question=ctx.questions.find(q=>q.id===plannedIds(session)[0]);
  const choice=(question.gabarito+1)%question.alternativas.length;
  const study=registerAttempt(ctx.study,question,choice,date,'a');
  const {study:updated,queued}=novelReview({...ctx,study,question,session,date,correct:false});
  assert.equal(queued.date,addDays(date,1));
  assert.ok(!plannedIds(session).includes(queued.id));
  assert.equal(ctx.graph.byQuestion.get(question.id),ctx.graph.byQuestion.get(queued.id));
  assert.equal(updated.cards[queued.id].repetitions,0);
});

test('review is prioritized and calendar task only closes after the whole list', {skip:!baseline},()=>{
  const ctx=fixture();
  const ids=ctx.questions.slice(0,3).map(q=>q.id);
  const task={id:'planned',date,start:600,kind:'Questões',title:'Uma lista guiada',questionIds:ids.slice(0,2),minutes:10};
  const study={...ctx.study,tasks:[task],cards:{[ids[2]]:{due:date}}};
  const path={...planOf(study,{trail:''}),v:1,id:'test',position:0,results:{}};
  assert.deepEqual(plannedIds(path),[ids[2],...ids.slice(0,2)]);
  let status={...study,guidedSession:path};
  status=finishStep(status,path,activeStep(path),{date,outcome:'complete'});
  const next=()=>activeStep(status.guidedSession);
  status=finishStep(status,status.guidedSession,next(),{date,outcome:'complete'});
  assert.equal(status.tasks[0].doneDate,undefined);
  assert.equal(finishStep(status,status.guidedSession,next(),{date,outcome:'skip'}).tasks[0].doneDate,undefined);
  assert.equal(finishStep(status,status.guidedSession,next(),{date,outcome:'complete'}).tasks[0].doneDate,date);
});

test('paused session and corrected answer round-trip in portable backup',{skip:!baseline},()=>{
  const plan=planOf(emptyStudy(),{});
  const item=plan.steps[1];
  const session={...plan,v:1,id:'restored',updatedAt:now,position:1,paused:true,ended:false,results:{[stepKey(item)]:{choice:0,correct:false}}};
  const backup=readStudyExport({format:'bbf.study',version:1,study:{...emptyStudy(),guidedSession:session}});
  assert.equal(backup.study.guidedSession.paused,true);
  assert.equal(backup.study.guidedSession.results[stepKey(item)].correct,false);
});

test('seven-day rehearsal preserves scheduled windows when a day shrinks',{skip:!baseline},()=>{
  const ctx=fixture();
  const preferences={goal:'ENEM',weekly:330,minutes:[60,60,90,60,0,60,0],startTimes:Array(7).fill(8*60),blockMinutes:25};
  const fixed={id:'fixed',kind:'Compromisso',date:addDays(date,2),start:520,minutes:25,fixed:true,title:'Compromisso protegido'};
  let serial=0;
  const make=(study,reorganize=false,from=date)=>schedulePlan({...ctx,study,week:date,date:from,reorganize,id:()=> 'task-'+ ++serial});
  const week=make({...ctx.study,tasks:[fixed],preferences});
  const done={...week.blocks.find(row=>row.kind==='Aula'),doneDate:date};
  const changed={...preferences,minutes:[60,20,90,60,0,60,0]};
  const replan=make({...ctx.study,preferences:changed,tasks:week.tasks.map(row=>row.id===done.id?done:row)},true,addDays(date,1));
  assert.deepEqual(replan.tasks.find(row=>row.id===fixed.id),fixed);
  assert.deepEqual(replan.tasks.find(row=>row.id===done.id),done);
  for(const plan of [week,replan]) {
    const current=plan===week?preferences:changed;
    const timed=plan.blocks.filter(row=>row.start!==undefined).sort(byTime);
    for(const block of timed) {
      const {start,end}=bounds(current,block.date);
      assert.ok(block.start>=start&&block.start+block.minutes<=end);
      assert.ok(!timed.some(other=>overlapping(block,other)));
      assert.ok(!overlapping(block,fixed));
    }
    assert.ok(plan.total<=preferences.weekly);
  }
});
