import assert from 'node:assert/strict';
import test from 'node:test';
import { emptyStudy } from '../../study.mjs';
import { mergeStudyExport, readStudyExport } from '../../portable.mjs';
import { buildGraph, pathTo, validateGraph } from '../knowledge/graph.mjs';
import { assess, learningLevel, masteryStatus } from '../mastery/model.mjs';
import { chooseDiagnostic } from '../diagnostic/probe.mjs';
import { adaptiveItem } from '../adaptive/select.mjs';
import { nextActions } from '../recommendations/next.mjs';
import { dueCard, recall, reviewCard } from '../memory/fsrs.mjs';
import { appendEvent, event, learningEvidence, mergeEvents } from '../persistence/events.mjs';
import { pendingEnvelope, reconcileEvents } from '../persistence/sync.mjs';
import { nativeReference, bbfContentId } from '../integration/studium.mjs';
import { selectiveProvider } from '../core/provider.mjs';
import { generate, similarSeed, templates } from '../assessment/templates.mjs';

const fact=(id,required=[])=>({id,required,recommended:[],related:[]});
const at=Date.parse('2026-12-03T14:00:00Z');
const date='2026-12-03';
const day=86400000;
const groups=[
  {id:'base',title:'Matemática básica',section:'Matemática',items:[{key:'a',title:'Aritmética'}]},
  {id:'fn',title:'Funções',section:'Matemática',items:[{key:'b',title:'Função quadrática'},{key:'c',title:'Equações'}]},
];
const questions=Array.from({length:35},(_,i)=>({id:'q'+i,aula:i<14?'a':i<29?'b':'c',level:i<14?2:3,alternativas:['sim','não'],gabarito:0}));
const metadataFor=({level})=>({level,inferred:false});
const graph=buildGraph(groups,questions,metadataFor);
const assessStudy=study=>assess(graph,questions,study,metadataFor,at);
const profile=(ids,choice=true,extra={})=>({...emptyStudy(),events:ids.map((q,i)=>event('e'+i,'question_answered',q.id,at-60000+i,{correct:choice,level:q.level,...extra}))});

test('knowledge graph preserves stable question links, topological constraints and rationale',()=>{
  assert.equal(graph.byQuestion.size,35);
  assert.deepEqual(graph.byId.get('t:fn').recommended,['t:base']);
  assert.match(graph.reasons.get('t:fn|t:base'),/expressões/);
  assert.ok(pathTo(graph,'m:quadratica').some(node=>node.id==='m:coef'));
  assert.ok(pathTo(graph,'h:b',{recommend:true}).some(node=>node.id==='t:base'));
  assert.throws(()=>validateGraph([fact('a',['b']),fact('b',['a'])]),/Ciclo/);
  assert.throws(()=>validateGraph([fact('a',['b'])]),/ausente/);
});

test('a lesson, lucky answer, or many nearly identical answers cannot establish mastery',()=>{
  const watched=appendEvent(emptyStudy(),event('watch','lesson_completed','a',at));
  assert.equal(assessStudy(watched).states.size,0);
  const alone=assessStudy(profile(questions.slice(0,1))).states.get('h:a');
  assert.ok(alone.p>.5&&alone.confidence<.2);
  assert.equal(learningLevel(alone),1);
  const same=assessStudy(profile(Array(80).fill(questions[0]))).states.get('h:a');
  assert.equal(same.independent,1);
  assert.ok(same.p<.67);
  const distinct=assessStudy(profile(questions.slice(0,14))).states.get('h:a');
  assert.ok(distinct.p>.8&&distinct.confidence>.8);
  assert.equal(masteryStatus(distinct),'Dominado');
  assert.ok(learningLevel(distinct)>2);
});

test('assistance, prior mistakes and response time are handled independently',()=>{
  const sample=questions.slice(0,8);
  const assisted=assessStudy(profile(sample,true,{assisted:true})).states.get('h:a');
  const revealed=assessStudy(profile(sample,true,{revealed:true})).states.get('h:a');
  const slow=assessStudy(profile(sample,true,{seconds:3500})).states.get('h:a');
  const fast=assessStudy(profile(sample,true,{seconds:12})).states.get('h:a');
  const missed=assessStudy(profile(sample,false)).states.get('h:a');
  assert.equal(assisted.independent,0);
  assert.equal(revealed.confidence,0);
  assert.equal(slow.p,fast.p);
  assert.ok(fast.p>assisted.p&&assisted.p>revealed.p&&missed.p<.4);
});

test('diagnostic is deterministic, excludes families already asked and stops at the limit',()=>{
  const input={graph,questions,metadataFor,assessment:assessStudy(emptyStudy())};
  const start=chooseDiagnostic(input);
  assert.equal(chooseDiagnostic(input).question.id,start.question.id);
  const answers=[{id:start.question.id,family:start.question.id,skill:start.skill,correct:false}];
  const next=chooseDiagnostic({...input,session:{answers}});
  assert.notEqual(next.question.id,start.question.id);
  assert.equal(chooseDiagnostic({...input,session:{answers:Array(10).fill(answers[0])}}).question,null);
});

test('next action adapts to evidence, returns real IDs and respects time and chosen discipline',()=>{
  const profileGap=profile(questions.slice(0,8),false);
  const run=(study,minutes)=>nextActions({graph,questions,metadataFor,study,date,minutes,assessment:assessStudy(study)});
  assert.ok(run(emptyStudy(),20).every(row=>row.type==='diagnostic'));
  assert.ok(run(profileGap,45).some(row=>row.type==='theory'));
  assert.ok(run(profileGap,9).every(row=>row.minutes<=9&&questions.some(question=>question.id===row.question)));
  assert.equal(run({...profileGap,preferences:{subjects:['Física']}},45).length,0);
  const assessment=assessStudy(profile(questions.slice(0,14)));
  assert.equal(adaptiveItem(graph,questions,assessment,metadataFor,{skill:'h:a',novelOnly:true}).item,null);
});

test('FSRS migrates on first real review, preserves actual timestamps and supports four grades',()=>{
  const legacy={due:date,interval:14,repetitions:5,ease:2.5,lapses:1};
  assert.equal(recall(legacy,at),null);
  const cards=['again','hard','good','easy'].map(grade=>reviewCard(legacy,grade,at));
  assert.ok(cards.every(card=>card.fsrs.reps===1&&card.fsrs.last_review===at));
  assert.ok(cards[0].dueAt<=cards[1].dueAt&&cards[1].dueAt<=cards[2].dueAt&&cards[2].dueAt<cards[3].dueAt);
  assert.equal(dueCard(cards[0],at),false);
  assert.equal(dueCard(cards[0],cards[0].dueAt),true);
  assert.ok(recall(cards[3],at+day)>recall(cards[3],at+30*day));
  assert.throws(()=>reviewCard(cards[0],'good',at-60),/anterior/);
});

test('events deduplicate historical attempts and export only educational fields',()=>{
  const row=event('attempt','question_answered','q0',at,{correct:true,choice:0,email:'ignorado',level:2});
  const base={...emptyStudy(),attempts:[{id:'attempt',question:'q0',choice:0,correct:true,date}]};
  const study=appendEvent(base,row);
  assert.equal(appendEvent(study,row),study);
  assert.equal(learningEvidence(study).length,1);
  assert.equal(row.data.email,undefined);
  assert.deepEqual(mergeEvents(study.events,[{...row,v:2}],[row]),[row]);
  const exported=readStudyExport({format:'bbf.study',version:1,study});
  const result=mergeStudyExport(study,{},exported);
  assert.equal(result.study.events.length,1);
  const upload=pendingEnvelope(study,[],0);
  assert.deepEqual(upload.events,[row]);
  const after=reconcileEvents(study,{...upload,revision:1});
  assert.equal(pendingEnvelope(after.study,after.acknowledged,after.revision).events.length,0);
});

test('backup preserves FSRS and authored flashcards across reimport',()=>{
  const cards={m:reviewCard({},'good',at)};
  const original={...emptyStudy(),cards,memoryItems:{m:{kind:'fact',front:'Fórmula?',back:'v = s/t'}},retention:.92};
  const incoming=readStudyExport({format:'bbf.study',version:1,study:original});
  const merged=mergeStudyExport(emptyStudy(),{},incoming).study;
  assert.deepEqual(merged.cards,cards);
  assert.deepEqual(merged.memoryItems,original.memoryItems);
  assert.equal(merged.retention,.92);
});

for(const template of templates) test(template.id+' validates 1,024 deterministic seeds',()=>{
  for(let i=0;i<1024;i++) {
    const seed=similarSeed(18373,i);
    const question=generate(template.id,seed);
    assert.ok(template.verify(question.params,question.choices[question.gabarito]));
    assert.equal(question.choices.filter(value=>template.verify(question.params,value)).length,1);
    assert.equal(new Set(question.alternativas).size,4);
    assert.equal(question.hints.length,4);
    assert.deepEqual(question,generate(template.id,seed));
  }
});

test('NativePack interoperability preserves canonical references and rejects drafts',()=>{
  const q={questionKey:'math:1',providerId:'provider-1',documentId:'exam-1',year:2026,status:'published',phase:'first'};
  const pack={version:1,questions:[q],documents:[{documentId:q.documentId,providerId:q.providerId,year:q.year}]};
  const entry=nativeReference(pack,q.questionKey);
  assert.equal(entry.id,'studium/native/provider-1/2026/math%3A1');
  assert.equal(entry.requiresNativeRenderer,true);
  assert.match(bbfContentId('m:mru','skill'),/^bbf\/skill\//);
  assert.throws(()=>nativeReference({...pack,questions:[{...q,status:'draft'}]},q.questionKey),/publicável/);
});

test('selective assistance has no provider or call on the production default',async()=>{
  let invoked=0;
  const adapter={request:async()=>++invoked};
  assert.equal((await selectiveProvider({},adapter).request('tutor',{})).status,'unavailable');
  assert.equal(invoked,0);
  const later=selectiveProvider({consent:true,validate:(intent,data)=>intent==='tutor'&&data===1},adapter);
  assert.equal((await later.request('tutor',{}, {maxUnits:4})).status,'review_required');
  assert.equal(invoked,1);
});
