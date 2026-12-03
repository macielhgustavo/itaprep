import { model, probability } from '../core/config.mjs';
import { familyOf } from '../mastery/model.mjs';

export function chooseDiagnostic({graph,questions,assessment,metadataFor,session,subject}) {
  const answers=session?.answers??[];
  if(answers.length>=model.maximumDiagnostic) return {question:null,reason:'Limite de dez itens atingido.'};
  const ids=new Set(answers.map(answer=>answer.id));
  const families=new Set(answers.map(answer=>answer.family));
  const last=answers.at(-1);
  const focusSkill=graph.byId.get(last?.skill);
  const topic=topicFor(graph,focusSkill);
  const priors=new Set(topic?.recommended??[]);
  let best=null;
  for(const question of questions) {
    const skill=graph.byQuestion.get(question.id), node=graph.byId.get(skill);
    if(!node||(subject&&node.subject!==subject)||ids.has(question.id)||families.has(familyOf(question))) continue;
    const evidence=assessment.states.get(skill);
    if(evidence?.confidence>=model.calibrationGate&&evidence.independent>=model.independentMinimum) continue;
    const measured=metadataFor(question);
    const parent=topicFor(graph,node);
    const success=probability((evidence?.p??.5)+(3-(measured.level??3))*.095);
    const uncertainty=1-(evidence?.confidence??0);
    // Bernoulli variance near the current difficulty estimate acts as an information surrogate.
    const information=4*success*(1-success)*uncertainty;
    const fresh=assessment.seen.has(question.id)?0:.35;
    const prerequisite=last&&!last.correct&&(priors.has(parent?.id)||focusSkill?.required.includes(skill)) ? .55 : 0;
    const over=measured.level>3&&(!evidence||evidence.p<.61) ? .42 : 0;
    const initial=answers.length===0&&session?.skill===skill? .3 : 0;
    const score=information+fresh+prerequisite+initial-over;
    if(!best||score>best.score||(score===best.score&&question.id<best.question.id)) best={question,skill,score,prerequisite};
  }
  return best?{...best,reason:best.prerequisite?'Sondar um pré-requisito relacionado ao último erro.':'Reduzir incerteza com um item de dificuldade informativa.'}:
    {question:null,reason:'Os itens distintos disponíveis foram esgotados ou já há evidência suficiente nesse recorte.'};
}

function topicFor(graph,node) {
  while(node&&node.kind!=='assunto') node=graph.byId.get(node.parent);
  return node;
}

export function diagnosticSummary(answers) {
  return answers.length<3?'Evidência insuficiente. Complete mais itens para investigar os padrões.':
    answers.filter(row=>!row.correct).length>=2?'Há pontos a investigar. Confira as lacunas no mapa e teste os conceitos relacionados.':
      'A amostra foi favorável. O domínio depende de confirmar o desempenho em exercícios diferentes.';
}
