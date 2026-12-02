import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { emptyStudy } from '../study.mjs';
import { attemptsOf, catalogIndex, examQuestions, metadata, planWeek, rateCard, recommend, registerAttempt, subjectMetrics, validatePreferences } from '../learning.mjs';
import { examSummary } from '../extras.mjs';
import { mathText } from '../math.mjs';
import { mergeStudyExport, readStudyExport } from '../portable.mjs';

const day='2026-12-02';
const group={id:'m1',section:'Matemática',title:'Funções',items:[{key:'m1:01',title:'Função afim'}]};
const question={id:'q1',aula:'m1:01',alternativas:['1','2'],gabarito:1,origem:'Questão autoral',nivel:3};

test('answers keep history, create a review on a mistake, and retain legacy data',()=>{
  const before={...emptyStudy(),answers:{legacy:{choice:0,correct:true,date:day}}};
  const miss=registerAttempt(before,question,0,day,'try1',12);
  const hit=registerAttempt(miss,question,1,day,'try2',9);
  assert.equal(hit.answers.q1.correct,true);
  assert.equal(hit.cards.q1.due,day);
  assert.equal(attemptsOf(hit).length,3);
  assert.equal(miss.attempts.length,2);
  assert.throws(()=>registerAttempt(hit,question,-1,day,'no'));
});

test('spaced repetition advances with good retention and resets after a lapse',()=>{
  const first=rateCard(undefined,'good',day);
  const second=rateCard(first,'good',first.due);
  assert.equal(first.due,'2026-12-03');
  assert.equal(second.interval,6);
  const again=rateCard(second,'again',second.due);
  assert.equal(again.repetitions,0);
  assert.equal(again.interval,1);
  assert.equal(again.lapses,1);
  assert.ok(rateCard(second,'easy',second.due).interval>second.interval);
});

test('analytics uses graded attempts and excludes missing timing samples',()=>{
  const changed=registerAttempt(registerAttempt(emptyStudy(),question,0,day,'first',null),question,1,day,'second',22);
  const [metric]=subjectMetrics([question],[group],changed);
  assert.equal(metric.accuracy,.5);
  assert.equal(metric.averageSeconds,22);
  assert.equal(metric.mastery,.5);
  assert.equal(recommend([group],[question],changed,day)[0].action,'Revisar erros');
  assert.equal(metadata(question,catalogIndex([group])).reference,'');
});

test('planner reschedules overdue work, respects availability, and preserves prior task objects',()=>{
  const task={id:'task',date:'2026-12-01',title:'Leitura',minutes:25,kind:'Leitura',doneDate:null};
  const prefs=validatePreferences({goal:'ITA / IME',weekly:110,minutes2:60,minutes4:50});
  const study={...emptyStudy(),tasks:[task],preferences:prefs};
  let counter=0;
  const planned=planWeek(study,recommend([group],[question],study,day),day,()=>`plan${++counter}`);
  assert.equal(task.date,'2026-12-01');
  assert.equal(planned.find(row=>row.id==='task').date,day);
  assert.equal(planned.filter(row=>row.date===day).reduce((sum,row)=>sum+row.minutes,0),55);
  assert.ok(planned.every(row=>[day,'2026-12-04'].includes(row.date)));
  assert.throws(()=>validatePreferences({goal:'Fundamentos',minutes0:361}));
});

test('exam filters work and unanswered questions count toward the total',()=>{
  const idx=catalogIndex([group]);
  const ids=examQuestions([question,{...question,id:'q2'}],idx,{subject:'Matemática',group:'m1',level:'3',count:2},pool=>pool);
  assert.deepEqual(ids,['q1','q2']);
  const summary=examSummary({ids,picks:{q1:1}},new Map([['q1',question],['q2',{...question,id:'q2'}]]),idx);
  assert.deepEqual(summary,{correct:1,subjects:[{subject:'Matemática',count:2,correct:1,answered:1}]});
});

test('portable backup merges identified attempts, preserves local choices and rejects invalid formats',()=>{
  const old=registerAttempt(emptyStudy(),question,0,day,'first');
  const current=registerAttempt(old,question,1,day,'second');
  const incoming=readStudyExport({format:'bbf.study',version:1,study:old,progress:{'m1:01':true}});
  const merged=mergeStudyExport(current,{},incoming);
  assert.equal(merged.study.attempts.length,2);
  assert.equal(merged.study.answers.q1.correct,true);
  assert.equal(merged.progress['m1:01'],true);
  assert.throws(()=>readStudyExport({study:old,version:2}));
});

test('MathML renders explicit formulas and escapes imported markup',()=>{
  assert.match(mathText(String.raw`\(\frac{x^2}{4}\)`),/<mfrac>.*<msup>/);
  assert.doesNotMatch(mathText('<img src=x>'),/<img/);
  assert.doesNotMatch(mathText(String.raw`\( <script> \)`),/<script/);
});

test('full catalog keeps all baseline IDs and has unique prompts and choices',async (t)=>{
  const directory=new URL('../acervo/matematica.json',import.meta.url);
  try { await readFile(directory); } catch(error) {
    if (error.code!=='ENOENT') throw error;
    t.skip('The authorized catalog package is supplied separately.');
    return;
  }
  const native=global.fetch;
  global.fetch=async location=>({ok:true,json:async()=>JSON.parse(await readFile(location,'utf8'))});
  try {
    const {loadPublished}=await import('../acervo.mjs');
    const {data,questions}=await loadPublished();
    assert.equal(data.groups.flatMap(group=>group.items).length,372);
    assert.equal(data.documents.flatMap(group=>group.items).length,400);
    assert.equal(questions.length,1266);
    assert.equal(new Set(questions.map(question=>question.id)).size,questions.length);
    assert.equal(new Set(questions.map(question=>question.enunciado.trim().toLowerCase())).size,questions.length);
    for(const row of questions) {
      assert.ok(row.alternativas[row.gabarito]);
      assert.equal(new Set(row.alternativas.map(choice=>choice.toLowerCase())).size,row.alternativas.length,row.id);
    }
    assert.equal(questions.filter(question=>question.id.startsWith('progressao-')).length,108);
  } finally { global.fetch=native; }
});
