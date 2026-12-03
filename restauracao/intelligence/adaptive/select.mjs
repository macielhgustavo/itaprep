import { familyOf, learningLevel } from '../mastery/model.mjs';

export function chooseItem(candidates,assessment,{level=1,metadataFor,excluded=new Set(),avoidFamilies=new Set(),fallback=false}) {
  const scored=candidates.filter(question=>!excluded.has(question.id)&&(fallback||!assessment.seen.has(question.id))).map(question=>{
    const meta=metadataFor(question);
    const distance=Math.abs((meta.level??2)-level);
    const novelty=Number(!assessment.seen.has(question.id));
    return {question,score:3*novelty-distance*1.2-(avoidFamilies.has(familyOf(question))?4:0)-(meta.inferred?.2:0)};
  }).sort((a,b)=>b.score-a.score||a.question.id.localeCompare(b.question.id));
  return scored[0]?.question??null;
}

export function adaptiveItem(graph,questions,assessment,meta,{skill,offset=0,recent=[],families=[],novelOnly=false}={}) {
  const node=graph.byId.get(skill);
  const candidates=node?questions.filter(question=>node.questions.includes(question.id)):questions;
  const level=Math.max(1,Math.min(6,learningLevel(assessment.states.get(skill))+offset));
  const options={level,metadataFor:meta,excluded:new Set(recent),avoidFamilies:new Set(families)};
  return {item:chooseItem(candidates,assessment,options)??(!novelOnly?chooseItem(candidates,assessment,{...options,fallback:true}):null),level};
}
