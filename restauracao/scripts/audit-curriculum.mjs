import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { performance } from 'node:perf_hooks';
import { loadPublished } from '../acervo.mjs';
import { emptyStudy } from '../study.mjs';
import { curriculum, createCurriculum, evidenceProfile, learningPath } from '../intelligence/curriculum/graph.mjs';
import { lessons } from '../intelligence/curriculum/content.mjs';
import { families, exercise } from '../intelligence/curriculum/practice.mjs';
import { labs } from '../intelligence/curriculum/labs.mjs';
import { event } from '../intelligence/persistence/events.mjs';

const prev=globalThis.fetch;
globalThis.fetch=async url=>({ok:true,json:async()=>JSON.parse(await readFile(url,'utf8'))});
const begin=performance.now();
let catalog;
try {catalog=await loadPublished();}
finally {globalThis.fetch=prev;}
const catalogMs=performance.now()-begin;

const questionIds=new Set(catalog.questions.map(question=>question.id));
const lessonIds=new Set(catalog.data.groups.flatMap(group=>group.items.map(lesson=>lesson.key)));
const refs=curriculum.micro.flatMap(node=>node.questionRefs);
assert.equal(new Set(refs).size,refs.length);
assert.ok(refs.every(ref=>questionIds.has(ref)));
assert.ok(curriculum.micro.flatMap(node=>node.lessonRefs).every(ref=>lessonIds.has(ref)));

const now=Date.parse('2027-02-01T15:00:00Z');
const eventAt=(id,seed,ago,correct=true,assisted=false)=>{
  const item=exercise(id,seed);
  return event(item.id,'question_answered',item.id,now-86400000*ago,{skill:item.definition.skill,family:id,correct,assisted,level:item.definition.level});
};
const a=eventAt('afim-direta',91,55),b=eventAt('afim-transferencia',141,40),c=eventAt('afim-direta',4123,20),d=eventAt('afim-transferencia',999,1,false);
const profiles=[
  ['iniciante',[]],['lacuna na transferência',[a,d]],['avançado',[a,b,c]],
  ['disponibilidade variável',[a,d],[0,15,0,10,25,0,0]],['esquecimento simulado',[a,b,c,d]],
  ['tentativas concentradas em uma família',Array.from({length:18},(_,i)=>eventAt('afim-direta',i,50-i))],
  ['dicas frequentes',[a,eventAt('afim-transferencia',329,9,true,true)]],
  ['progresso irregular',[a,eventAt('afim-transferencia',445,12,false),eventAt('afim-transferencia',446,3,true)]],
];
const outcomes=profiles.map(([name,events,availability])=>{
  const profile=evidenceProfile({...emptyStudy(),events},now);
  const plan=learningPath({target:'guia:afim',profile,budget:90,deadline:'2027-03-15',now,availability});
  const row=profile.get('guia:afim');
  return {name,status:row.state,attempts:row.attempts,plannedMinutes:plan.elapsed,unplaced:plan.unplaced};
});

const benchmark=(fn,runs=320)=>{
  for(let i=0;i<30;i++) fn(i);
  const values=Array.from({length:runs},(_,i)=>{const t=performance.now();fn(i);return performance.now()-t;}).sort((a,b)=>a-b);
  return {runs,medianMs:+values[Math.floor(values.length/2)].toFixed(3),p95Ms:+values[Math.floor(values.length*.95)].toFixed(3)};
};
const profile=evidenceProfile({...emptyStudy(),events:[a,b,c]},now);
const all=[...curriculum.nodes.values()];
if(globalThis.gc) globalThis.gc();
console.log(JSON.stringify({
  before:{guidedMicrocompetencias:9,verifiedQuestionLinks:24,nativeCurriculumLessons:0,manipulableLabs:0,proceduralFamilies:6,bank:1274},
  after:{curriculumNodes:all.length,topics:all.filter(node=>node.kind==='Assunto').length,
    microcompetencias:curriculum.micro.length,topicsWithMappedMicrocompetencias:new Set(curriculum.micro.map(row=>row.topic)).size,
    verifiedQuestionLinks:refs.length,required:curriculum.micro.reduce((sum,row)=>sum+row.required.length,0),
    recommended:curriculum.micro.reduce((sum,row)=>sum+row.recommended.length,0),nativeCurriculumLessons:lessons.length,manipulableLabs:Object.keys(labs).length,
    newProceduralFamilies:families.length,totalProceduralFamilies:families.length+6,bank:catalog.questions.length},
  bench:{catalogReadAndBuildMs:+catalogMs.toFixed(3),graph:benchmark(()=>createCurriculum()),
    searchScan:benchmark(()=>all.filter(row=>row.name.toLowerCase().includes('movimento'))),
    generation:benchmark(i=>exercise(families[i%families.length].id,i)),
    plan:benchmark(()=>learningPath({profile,budget:75,now,deadline:'2027-03-15'})),
    processHeapMiB:+(process.memoryUsage().heapUsed/1048576).toFixed(2)},
  outcomes,
},null,2));
