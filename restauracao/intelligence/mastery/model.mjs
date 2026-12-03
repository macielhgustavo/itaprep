import { curatedFamilies } from '../guided/trails.mjs';
import { dayMs, model, probability, version } from '../core/config.mjs';
import { learningEvidence } from '../persistence/events.mjs';

export function familyOf(question) {
  if(!question) return '';
  if(question.family) return question.family;
  if(curatedFamilies.has(question.id)) return curatedFamilies.get(question.id);
  return /^(treino-ampliado|progressao)-/.test(question.id)?question.id.replace(/-\d+$/,''):question.id;
}

export function estimate(row,now=Date.now()) {
  const {a=model.prior,b=model.prior,attempts=0,independent=0,last=null}=row??{};
  const mass=a+b;
  const mean=a/mass;
  const weight=mass-2*model.prior;
  const age=last==null?null:Math.max(0,(now-last)/dayMs);
  const confidence=1-Math.exp(-Math.min(weight,independent)/model.confidenceScale);
  return {p:mean,confidence,attempts,independent,weight,age,uncertainty:Math.sqrt(a*b/(mass*mass*(mass+1))),
    last, recent:row?.recent??null, difficulty:row?.difficulty??null, series:row?.series??[],
    retention:age===null?null:probability(.5+(mean-.5)*Math.exp(-age/model.decayDays)),version:version.mastery};
}

function apply(row,evidence,level,family,now) {
  const prior=row??{a:model.prior,b:model.prior,attempts:0,seen:new Set(),family:new Set(),familyCount:new Map(),last:null,recent:null,difficulty:null,series:[]};
  const {data,content,at}=evidence;
  const repeated=prior.seen.has(content)||prior.family.has(family);
  const earlier=prior.familyCount.get(family)??0;
  const relevance=data.correct ? .88+.075*level : 1.25-.055*level;
  const weight=earlier>model.maximumWeightedRepetitions?0:relevance*(data.revealed?model.solutionWeight:data.assisted?model.assistedWeight:repeated?model.repeatedWeight:1)*
    (data.inferred?model.inferredWeight:1);
  prior.a+=data.correct?weight:0;
  prior.b+=data.correct?0:weight;
  prior.attempts++;
  prior.familyCount.set(family,earlier+1);
  prior.seen.add(content);
  if(!data.assisted&&!data.revealed) prior.family.add(family);
  prior.independent=prior.family.size;
  prior.last=at;
  prior.difficulty=prior.difficulty===null?level:prior.difficulty*.75+level*.25;
  if(now-at<=model.lookbackDays*dayMs) prior.recent=prior.recent===null?Number(data.correct):prior.recent*.75+Number(data.correct)*.25;
  prior.series.push({at,p:prior.a/(prior.a+prior.b)});
  if(prior.series.length>12) prior.series.shift();
  return prior;
}

export function assess(graph,questions,study,metadataFor,now) {
  const byQuestion=new Map(questions.map(question=>[question.id,question]));
  const rows=new Map();
  const seen=new Set();
  for(const evidence of learningEvidence(study)) {
    if(evidence.at>now) continue;
    const question=byQuestion.get(evidence.content);
    const skill=evidence.data.skill??graph.byQuestion.get(evidence.content);
    if(!graph.byId.has(skill)) continue;
    const meta=question?metadataFor(question):{};
    const level=Math.max(1,Math.min(6,evidence.data.level??meta.level??2));
    const family=evidence.data.family??(question?familyOf(question):evidence.content);
    seen.add(evidence.content);
    let current=graph.byId.get(skill);
    while(current) {
      const answer={...evidence,data:{...evidence.data,inferred:Boolean(meta.inferred)}};
      rows.set(current.id,apply(rows.get(current.id),answer,level,family,now));
      current=graph.byId.get(current.parent);
    }
  }
  return {states:new Map([...rows].map(([key,value])=>[key,estimate(value,now)])),seen,now};
}

export function masteryStatus(state,{blocked=false,due=false}={}) {
  if(due) return 'Revisão recomendada';
  if(blocked) return 'Fundamentos pendentes';
  if(!state?.attempts) return 'Não avaliado';
  if(state.p>=model.masteryThreshold&&state.confidence>=model.calibrationGate&&state.independent>=model.independentMinimum) return 'Dominado';
  return state.p>=.62?'Consolidação':'Em desenvolvimento';
}

export function learningLevel(state) {
  if(!state) return 1;
  let reached=1;
  for(const [i,limit] of model.levels.entries()) if(state.p>=limit.p&&state.independent>=limit.n&&
    (i===0||(state.difficulty??0)>=Math.max(1,i-.5))) reached=i+1;
  return reached;
}
