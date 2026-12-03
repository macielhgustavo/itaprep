import { model, version } from '../core/config.mjs';
import { chooseItem } from '../adaptive/select.mjs';
import { dueCard } from '../memory/fsrs.mjs';
import { learningLevel } from '../mastery/model.mjs';

export function nextActions({graph,questions,study,assessment,metadataFor,date,minutes=45,subject,limit=6}) {
  const byQuestion=new Map(questions.map(question=>[question.id,question]));
  const candidates=[];
  const priors=study.preferences?.priorities??[];
  const selected=study.preferences?.subjects??[];
  const levelGoal=study.preferences?.subjectLevels??{};
  for(const node of graph.nodes) {
    if(node.kind!=='habilidade'||!node.questions.length||subject&&node.subject!==subject||selected.length&&!selected.includes(node.subject)) continue;
    const state=assessment.states.get(node.id);
    const topic=graph.byId.get(graph.byId.get(node.parent)?.parent);
    const weakness=(topic?.recommended??[]).find(key=>{
      const s=assessment.states.get(key); return s?.independent>=2&&s.p<model.lowThreshold;
    });
    const required=node.required.find(key=>(assessment.states.get(key)?.p??.5)<.63||(assessment.states.get(key)?.independent??0)<3);
    const target=graph.byId.get(required??weakness)??node;
    const targeted=target.kind==='assunto'?(graph.skillsByTopic.get(target.id)??[]).flatMap(key=>graph.byId.get(key).questions):target.questions;
    const due=node.questions.find(id=>dueCard(study.cards?.[id],assessment.now??Date.parse(date+'T23:59:59Z')));
    const low=state?.p<model.lowThreshold&&state.independent>=2;
    const level=Math.min(learningLevel(state),levelGoal[node.subject]??6);
    const type=due?'review':required||weakness||low?'theory':!state||state.confidence<model.calibrationGate?'diagnostic':level>=5?'challenge':state.p>=model.masteryThreshold?'assessment':'practice';
    const duration=model.minutes[type];
    const actual=chooseItem(targeted.map(id=>byQuestion.get(id)).filter(Boolean),assessment,{level,metadataFor,fallback:true});
    const recent=state?.age!=null&&state.age<1;
    const priority=(due?model.ranking.review:0)+(low?model.ranking.observedGap:0)+(1-(state?.p??.5))*model.ranking.gap+(1-(state?.confidence??0))*model.ranking.uncertainty+
      (required||weakness?model.ranking.prerequisite:0)+(priors.includes(node.subject)?model.ranking.preference:0)-
      (recent?model.ranking.recency:0)+(study.preferences?.goal?.match(/ITA|IME/)&&['Matemática','Física'].includes(node.subject)?model.ranking.objective:0);
    if(duration>minutes) continue;
    const reason=due?'Há uma revisão vencida ligada a esta habilidade.':required||weakness?'Reforce '+target.name+' antes de avançar.':
      low?'As tentativas recentes indicam uma lacuna. Revise o conceito antes de praticar.':
      type==='diagnostic'?'A confiança é baixa. Uma questão inédita ajuda a estimar o domínio.':'O desempenho atual permite consolidar no nível '+level+'.';
    const lesson=target.lessons[0]??node.lessons[0];
    candidates.push({type,skill:node.id,subject:node.subject,group:target.group??node.group,lesson,question:due??actual?.id,
      priority,minutes:duration,reason,level,evidence:{attempts:state?.attempts??0,independent:state?.independent??0,confidence:state?.confidence??0,prerequisite:required??weakness??null},
      alternatives:[{type:'theory',content:lesson},{type:'practice',content:actual?.id}].filter(row=>row.content),version:version.engine});
  }
  return candidates.sort((a,b)=>b.priority-a.priority||a.skill.localeCompare(b.skill)).slice(0,limit);
}
