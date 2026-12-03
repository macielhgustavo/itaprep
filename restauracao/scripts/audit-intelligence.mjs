import { readFile, stat } from 'node:fs/promises';
import { loadPublished } from '../acervo.mjs';
import { catalogIndex, metadata } from '../learning.mjs';
import { emptyStudy, addDays, monday } from '../study.mjs';
import { schedulePlan } from '../calendar.mjs';
import { createEngine } from '../intelligence/core/engine.mjs';
import { nextActions } from '../intelligence/recommendations/next.mjs';
import { familyOf } from '../intelligence/mastery/model.mjs';
import { chooseDiagnostic } from '../intelligence/diagnostic/probe.mjs';
import { event } from '../intelligence/persistence/events.mjs';
import { templates } from '../intelligence/assessment/templates.mjs';

const date=process.argv[2]??'2026-12-03';
const start=addDays(monday(date),7);
const at=Date.parse(date+'T15:00:00Z');
const originalFetch=globalThis.fetch;
let catalog;
try {
  globalThis.fetch=async url=>({ok:true,json:async()=>JSON.parse(await readFile(url,'utf8'))});
  catalog=await loadPublished();
} finally { globalThis.fetch=originalFetch; }
const groups=catalog.data.groups, questions=catalog.questions;
const index=catalogIndex(groups);
const metadataFor=q=>metadata(q,index);
const setup=(minutes,weekly)=>({goal:'ENEM',minutes,weekly,startTimes:Array(7).fill(480)});
const engine=study=>createEngine({groups,questions,study,metadataFor,now:at});
const defaultPrefs=setup([180,180,240,180,180,240,0],1200);
const base={...emptyStudy(),preferences:defaultPrefs};
const {graph}=engine(base);
const sample=[...graph.byId.values()].filter(node=>node.kind==='habilidade').map(node=>{
  return [...new Map(node.questions.map(id=>questions.find(q=>q.id===id)).filter(Boolean).map(q=>[familyOf(q),q])).values()];
}).sort((a,b)=>b.length-a.length)[0];
const history=(n,correct)=>sample.slice(0,n).map((q,i)=>event('case:'+i,'question_answered',q.id,at-3600000+i,{correct:correct(i),choice:correct(i)?q.gabarito:(q.gabarito+1)%q.alternativas.length}));
const profiles=[
  ['iniciante',base],
  ['intermediário',{...base,events:history(7,i=>i!==2)}],
  ['avançado',{...base,events:history(15,()=>true)}],
  ['com lacuna',{...base,events:history(9,()=>false)}],
  ['inconsistente',{...base,events:history(12,i=>i%2===0)}],
  ['tempo escasso',{...base,preferences:setup([0,30,0,30,0,0,0],60)}],
  ['atrasado',{...base,cards:{[sample[0].id]:{due:addDays(date,-2),ease:2.5,interval:1,repetitions:0,lapses:1}},tasks:[{id:'overdue',date:addDays(start,-7),start:560,kind:'Aula',title:'Bloco em atraso',minutes:30,lesson:sample[0].aula,generated:true}]}],
];
const byKind=Object.fromEntries([...new Set(graph.nodes.map(node=>node.kind))].map(kind=>[kind,graph.nodes.filter(node=>node.kind===kind).length]));
const timings=[];
const results=profiles.map(([profile,study])=>{
  const score=engine(study);
  const diagnostic=chooseDiagnostic({...score,questions,metadataFor});
  const recommendations=nextActions({...score,study,questions,metadataFor,date,minutes:30,limit:3});
  let id=0;
  const plan=schedulePlan({study,progress:{},groups,questions,week:start,date,id:()=> 'b'+ ++id,reorganize:profile==='atrasado'});
  for(let sample=0;sample<24;sample++) {
    const before=performance.now();
    nextActions({...engine(study),study,questions,metadataFor,date,minutes:30,limit:3});
    timings.push(performance.now()-before);
  }
  const focal=score.assessment.states.get(graph.byQuestion.get(sample[0].id));
  return {profile,recorded:study.events.length,mastery:focal?Math.round(focal.p*100):null,
    confidence:focal?Math.round(focal.confidence*100):null,diagnostic:Boolean(diagnostic.question),
    next:recommendations.map(item=>item.type),scheduledMinutes:plan.total,blocks:plan.blocks.length};
});
timings.sort((a,b)=>a-b);
const median=Math.round(timings[Math.floor(timings.length*.5)]*100)/100;
const p95=Math.round(timings[Math.floor(timings.length*.95)]*100)/100;
const sizes=await Promise.all([stat(new URL('../intelligence/memory/vendor/fsrs-6.0.1.mjs',import.meta.url)),stat(new URL('../intelligence/view.mjs',import.meta.url))]);
console.log(JSON.stringify({
  date,counts:byKind,prerequisites:{required:graph.nodes.reduce((sum,node)=>sum+node.required.length,0),recommended:graph.nodes.reduce((sum,node)=>sum+node.recommended.length,0)},
  catalogQuestions:questions.length,associatedQuestions:graph.byQuestion.size,associationPct:Math.round(graph.byQuestion.size/questions.length*10000)/100,
  coveredSkills:graph.nodes.filter(node=>node.kind==='habilidade'&&node.questions.length).length,
  newFamilies:templates.length,templates:templates.map(({id,skill,subject,level})=>({id,skill,subject,level})),
  questionDifficultyInferred:questions.filter(question=>metadataFor(question).inferred).length,
  timings:{runs:timings.length,medianMs:median,p95Ms:p95},sizes:{vendorBytes:sizes[0].size,interfaceBytes:sizes[1].size},results,
},null,2));
