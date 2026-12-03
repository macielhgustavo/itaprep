import { masteryStatus } from '../mastery/model.mjs';

const inep='https://www.gov.br/inep/pt-br/centrais-de-conteudo/acervo-linha-editorial/publicacoes-institucionais/avaliacoes-e-exames-da-educacao-basica/matrizes-de-referencia-enem';
const ita='https://www.vestibular.ita.br/instrucoes/edital_2027.pdf';

export const objectives=[
  {id:'ENEM',version:'2026-reference',source:inep,structure:['Linguagens','Matemática','Ciências da Natureza','Ciências Humanas','Redação'],mapped:false},
  {id:'ITA',version:'2027-edital',source:ita,mapped:false},
  ...['IME','EsPCEx','AFA','EEAR','ESA','Personalizado'].map(id=>({id,version:'local-1',source:null,mapped:false})),
];
export const objectiveOf=key=>objectives.find(row=>row.id===key)||objectives.at(-1);

export function readiness(graph,assessment,study,progress={}) {
  const scope=study.preferences?.subjects??[];
  const selected=graph.nodes.filter(node=>(node.kind==='habilidade'||node.kind==='microcompetência')&&(!scope.length||scope.includes(node.subject)));
  const subjects=new Map();
  for(const node of selected) {
    const bucket=subjects.get(node.subject)??{name:node.subject,total:0,unassessed:0,developing:0,mastered:0,studied:0};
    const row=assessment.states.get(node.id);
    bucket.total++;
    bucket.unassessed+=Number(!row?.attempts);
    bucket.mastered+=Number(masteryStatus(row)==='Dominado');
    bucket.developing+=Number(Boolean(row?.attempts)&&masteryStatus(row)!=='Dominado');
    bucket.studied+=Number(node.lessons.some(key=>progress[key]||study.completed?.[key]));
    subjects.set(node.subject,bucket);
  }
  return [...subjects.values()];
}
