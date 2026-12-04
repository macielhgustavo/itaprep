import assert from 'node:assert/strict';
import test from 'node:test';
import { emptyStudy } from '../study.mjs';
import { readStudyExport, mergeStudyExport } from '../portable.mjs';
import { event } from '../intelligence/persistence/events.mjs';
import { curriculum, createCurriculum, evidenceProfile, learningPath, validateLessons } from '../intelligence/curriculum/graph.mjs';
import { lessons, microcompetencias, subjects } from '../intelligence/curriculum/content.mjs';
import { exercise, families, grade, nextSeed, parseNumber } from '../intelligence/curriculum/practice.mjs';
import { labState, labs } from '../intelligence/curriculum/labs.mjs';

const now=Date.parse('2026-12-22T15:00:00Z');
const day=86400000;
const record=(family,seed,days,correct=true,assisted=false)=>{
  const item=exercise(family,seed);
  return event(item.id,'question_answered',item.id,now-days*day,{skill:item.definition.skill,family,correct,level:item.definition.level,assisted});
};

test('all seven curriculum levels have durable IDs, valid links and topological ordering',()=>{
  assert.equal(curriculum.nodes.size,130);
  const indices=new Map(curriculum.order.map((id,i)=>[id,i]));
  for(const node of curriculum.nodes.values()) for(const id of [node.parent,...node.required].filter(Boolean)) assert.ok(indices.get(id)<indices.get(node.id));
  const malformed=microcompetencias.map(node=>node.id==='guia:proporcao'?{...node,required:['guia:afim']}:node);
  assert.throws(()=>createCurriculum(subjects,malformed),/Ciclo/);
  assert.throws(()=>createCurriculum(subjects,microcompetencias.map((node,i)=>i?node:{...node,topic:'fora'})),/ausente/);
  assert.deepEqual([...validateLessons(lessons)],Object.keys(labs));
  assert.throws(()=>validateLessons([{...lessons[0],blocks:lessons[0].blocks.slice(1)}]),/inválida/);
});

test('parser handles equivalent exact values and rejects arbitrary or malformed syntax',()=>{
  const claims=['1/2','0,5','0.500','50%','+0001/2'].map(value=>parseNumber(value,{percent:true}));
  assert.deepEqual(claims,Array(5).fill({n:1n,d:2n}));
  assert.deepEqual(parseNumber('−6/-4'),{n:3n,d:2n});
  for(const invalid of ['1/0','45%','3**2','NaN','1e99','0.1,2','process.exit()','1'.repeat(1000),'8kg']) assert.equal(parseNumber(invalid),null);
});

for(const family of families) test(family.id+' verifies one exact answer independently over 512 deterministic seeds',()=>{
  for(let i=0;i<512;i++) {
    const seed=(i*2654435761)>>>0;
    const item=exercise(family.id,seed);
    const other={n:item.answer.n+item.answer.d,d:item.answer.d};
    assert.equal(grade(item,item.formatted).correct,true);
    assert.equal(family.verify(item.parameters,other),false);
    assert.equal(grade(item,other.n+'/'+other.d).correct,false);
    assert.deepEqual(exercise(family.id,seed).parameters,item.parameters);
  }
});

test('domain needs direct and novel transfer without help, then a spaced independent variant',()=>{
  const direct=record('afim-direta',19,14), transfer=record('afim-transferencia',21,13);
  const delayed=record('afim-transferencia',989,1);
  const profile=events=>evidenceProfile({...emptyStudy(),events},now).get('guia:afim');
  assert.equal(profile([direct,record('afim-direta',800,1)]).consistent,false);
  assert.equal(profile([direct,record('afim-transferencia',22,3,true,true)]).transfer.size,0);
  assert.equal(profile([direct,transfer]).state,'Transferência demonstrada');
  assert.equal(profile([direct,transfer,delayed]).consistent,true);
  assert.equal(profile([direct,transfer,delayed,record('afim-transferencia',235,0,false)]).consistent,false);
  const set=[record('esteq-direta',1,0)];
  assert.notDeepEqual(exercise('esteq-direta',nextSeed('esteq-direta',set,1)).parameters,exercise('esteq-direta',1).parameters);
});

test('labs update only bounded inputs and agree with hand-computed reference values',()=>{
  assert.match(labState('afim',{a:-2,b:3}).summary,/f\(2\) = -1/);
  assert.match(labState('quadratica',{a:2,h:-2,k:3}).summary,/Mínimo de 3 em x = -2/);
  assert.match(labState('mru',{x0:12,v:-2}).summary,/Em 10 s: -8 m/);
  assert.equal(labState('esteq',{m:50}).bars[1].value,22);
  assert.equal(labState('esteq',{m:1000}).values.m,250);
  assert.throws(()=>labState('nope'),/indisponível/);
});

test('compiler keeps required foundations, skips demonstrated mastery and displays unavailable capacity',()=>{
  const profile=evidenceProfile(emptyStudy(),now);
  const options={target:'guia:afim',profile,budget:150,now,deadline:'2026-12-24'};
  const plan=learningPath(options);
  assert.equal(plan.output[0].skill,'guia:proporcao');
  assert.equal(plan.unplaced,0);
  const mastered=learningPath({...options,mastery:new Map([['guia:proporcao',{p:.91,confidence:.8,independent:10}]])});
  assert.equal(mastered.output[0].skill,'guia:afim');
  assert.equal(learningPath({...options,availability:Array(7).fill(0)}).elapsed,0);
  assert.ok(learningPath({...options,budget:5,deadline:'2026-12-22'}).unplaced>0);
  assert.ok(learningPath({...options,target:'guia:quadratica'}).output.length>learningPath({...options,target:'guia:quadratica',alternative:true}).output.length);
  assert.throws(()=>learningPath({...options,deadline:'2026-02-30'}),/válida/);
});

test('local curriculum reviews survive portable backup without reshaping existing stores',()=>{
  const card={due:'2026-12-23',seed:412,interval:1,repetitions:0,lapses:0,ease:2.5};
  const study={...emptyStudy(),curriculumCards:{'afim-direta':card,'lista-invalida':card}};
  const incoming=readStudyExport({format:'bbf.study',version:1,study,progress:{}});
  assert.deepEqual(mergeStudyExport(emptyStudy(),{},incoming).study.curriculumCards,{'afim-direta':card});
});

test('longitudinal rehearsal detects novice, guesser, assisted and retained profiles without false mastery',()=>{
  const profiles={
    novice:[],
    guesser:Array.from({length:30},(_,i)=>record('mru-direta',i,30-i)),
    assisted:[record('mru-direta',1,20),record('mru-transferencia',1,2,true,true)],
    retained:[record('mru-direta',10,28),record('mru-transferencia',21,14),record('mru-direta',19,1)],
    irregular:[record('mru-direta',10,28),record('mru-transferencia',21,14),record('mru-transferencia',1,0,false)],
  };
  for(const [id,events] of Object.entries(profiles)) {
    const profile=evidenceProfile({...emptyStudy(),events},now);
    assert.equal(profile.get('guia:velocidade').consistent,id==='retained',id);
    const plan=learningPath({target:'guia:velocidade',profile,budget:id==='irregular'?15:75,deadline:'2027-01-31',now});
    assert.ok(plan.elapsed<=plan.total);
    assert.equal(plan.total===0,id==='retained',id);
  }
});
