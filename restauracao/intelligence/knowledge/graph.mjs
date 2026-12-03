import { curatedBindings, curatedSkills } from '../guided/trails.mjs';
import { safeId, version } from '../core/config.mjs';

const domains={
  'Matemática':{id:'mat',areas:[['Álgebra',/funç|polin|equa|matemática básica|matriz|determin|sistemas/i],['Geometria',/geometria|trigono|vetores/i],['Contagem e dados',/probabil|combin|estat|conjuntos/i]],fallback:'Fundamentos e análise'},
  'Física':{id:'fis',areas:[['Mecânica',/cinemática|newton|movimento|energia|estática|gravitação|hidro/i],['Eletricidade',/eletro|circuitos|magnet/i],['Ondas e calor',/ond|óptic|ópt|temper|termo/i]],fallback:'Fundamentos da física'},
  'Química':{id:'qui',areas:[['Química geral',/atôm|ligaç|periódic|reinações|inorg|estequio|gases/i],['Físico-química',/soluç|equilíbrio|termo|eletro|cinética/i],['Química orgânica',/orgân|cadeias|isomer/i]],fallback:'Fundamentos da química'},
};

const explicit=[
 ['Funções','Matemática básica','Manipular expressões e equações ajuda a interpretar funções.'],
 ['Probabilidade','Combinatória','Contagem organiza o espaço amostral em problemas discretos.'],
 ['Cálculo para o ITA','Funções','Limites e derivadas operam sobre propriedades de funções.'],
 ['Determinantes','Matrizes','A leitura das linhas e colunas antecede o cálculo do determinante.'],
 ['Leis de Newton','Cinemática','A aceleração conecta a descrição do movimento às forças.'],
 ['Trabalho e energia','Leis de Newton','A análise de forças ajuda a identificar o trabalho realizado.'],
 ['Eletrodinâmica','Eletrostática','Carga e potencial fundamentam modelos de circuitos.'],
 ['Hidrodinâmica','Hidrostática','A pressão estática é uma das grandezas da equação de Bernoulli.'],
 ['Soluções e misturas','Cálculo estequiométrico','Quantidade de matéria ajuda a calcular concentração molar.'],
 ['Equilíbrio Químico','Cálculo estequiométrico','A proporção molar permite expressar as alterações no equilíbrio.'],
 ['Eletroquímica','Reações inorgânicas','Equações de reação ajudam a balancear processos de oxirredução.'],
];

const curated=[
 ['quadratica','Matemática','Vértice de uma função quadrática','Transformar a expressão em forma canônica e identificar as coordenadas do vértice.',/quadrática|segundo grau|parábola/i],
 ['mru','Física','Posição em movimento uniforme','Relacionar posição inicial, velocidade algébrica e intervalo de tempo.',/\bMRU\b|uniforme(?!mente)/i],
 ['mol','Química','Quantidade de matéria','Converter entre massa, quantidade de matéria e massa molar.',/mol|estequiom/i],
];

export function validateGraph(nodes) {
  const byId=new Map();
  for(const node of nodes) {
    if(!safeId(node.id)||byId.has(node.id)) throw Error('ID inválido ou repetido no grafo.');
    byId.set(node.id,node);
  }
  const path=new Set();
  const visited=new Set();
  const order=[];
  function visit(id) {
    if(path.has(id)) throw Error('Ciclo no grafo de conhecimento: '+id);
    if(visited.has(id)) return;
    const node=byId.get(id);
    if(!node) throw Error('Dependência ausente: '+id);
    path.add(id);
    for(const dependency of [node.parent,...node.required].filter(Boolean)) visit(dependency);
    for(const edge of [...node.recommended,...node.related]) if(!byId.has(edge)) throw Error('Habilidade relacionada ausente: '+edge);
    path.delete(id);
    visited.add(id);
    order.push(id);
  }
  for(const id of byId.keys()) visit(id);
  return order;
}

export function buildGraph(groups,questions,metadataFor) {
  const byId=new Map();
  const byLesson=new Map();
  const byQuestion=new Map();
  const skillsByTopic=new Map();
  const moduleByTitle=new Map();
  const questionsByLesson=new Map();
  for(const item of questions) {
    const list=questionsByLesson.get(item.aula)??[];
    list.push(item);
    questionsByLesson.set(item.aula,list);
  }
  const put=(id,name,subject,kind,parent,fields={})=>{
    if(!byId.has(id)) byId.set(id,{id,name,subject,kind,parent,description:name,required:[],recommended:[],related:[],levels:[],
      lessons:[],questions:[],estimatedMinutes:null,objectives:[],origin:'vínculo do acervo BBF',version:version.graph,...fields});
    return byId.get(id);
  };
  for(const group of groups) {
    const domain=Object.hasOwn(domains,group.section)?domains[group.section]:null;
    if(!domain) continue;
    const root=put(domain.id,group.section,group.section,'disciplina',null);
    const areaIndex=domain.areas.findIndex(([,match])=>match.test(group.title));
    const areaName=domain.areas[areaIndex]?.[0]??domain.fallback;
    const area=put(domain.id+':a'+(areaIndex+1),areaName,group.section,'área',root.id);
    const topic=put('t:'+group.id,group.title,group.section,'assunto',area.id,{group:group.id,lessons:group.items.map(item=>item.key)});
    moduleByTitle.set(group.title,topic);
    const skills=[];
    for(const lesson of group.items) {
      const items=questionsByLesson.get(lesson.key)??[];
      const levels=[...new Set(items.map(item=>metadataFor(item).level))].sort((a,b)=>a-b);
      const sub=put('s:'+lesson.key,lesson.title,group.section,'subassunto',topic.id,{group:group.id,lessons:[lesson.key]});
      const skill=put('h:'+lesson.key,'Aplicar · '+lesson.title,group.section,'habilidade',sub.id,{
        description:'Resolver questões vinculadas a esta aula. Classificação inferida do vínculo editorial, sujeita a revisão.',
        group:group.id,levels,lessons:[lesson.key],questions:items.map(item=>item.id),estimatedMinutes:25,origin:'associação por aula, inferida',
      });
      skills.push(skill.id);
      byLesson.set(lesson.key,skill.id);
      for(const item of items) byQuestion.set(item.id,skill.id);
    }
    skillsByTopic.set(topic.id,skills);
  }
  const reasons=new Map();
  for(const [after,before,why] of explicit) {
    const to=moduleByTitle.get(after), from=moduleByTitle.get(before);
    if(!to||!from) continue;
    // Whole-module requirements stay recommended: not every item needs the module.
    to.recommended.push(from.id);
    reasons.set(to.id+'|'+from.id,why);
  }
  for(const [key,subject,name,description,match] of curated) {
    const skill=[...byId.values()].find(node=>node.kind==='habilidade'&&node.subject===subject&&match.test(node.name)&&node.questions.length);
    if(!skill) continue;
    put('m:'+key,name,subject,'microcompetência',skill.id,{description,group:skill.group,lessons:skill.lessons,levels:skill.levels,
      estimatedMinutes:12,related:[skill.id],origin:'definição editorial para template; validação por questão procedural'});
    skill.related.push('m:'+key);
    if(key==='quadratica') {
      const coefficients=put('m:coef','Identificar o coeficiente linear',subject,'microcompetência',skill.id,{
        description:'Expandir a forma canônica e identificar o coeficiente de x.',
        group:skill.group,lessons:skill.lessons,levels:[1],estimatedMinutes:10,related:[skill.id],origin:'definição editorial para template',
      });
      byId.get('m:quadratica').required.push(coefficients.id);
      reasons.set('m:quadratica|m:coef','Identificar o coeficiente linear é necessário para aplicar a relação xᵥ = −b/(2a) na trilha adotada.');
      skill.related.push(coefficients.id);
    }
  }
  for(const item of curatedSkills) {
    const parent=byId.get(byLesson.get(item.lesson));
    if(!parent) continue;
    const confirmed=questions.filter(question=>curatedBindings.get(question.id)===item.id&&question.aula===item.lesson);
    put(item.id,item.name,item.subject,'microcompetência',parent.id,{description:item.concept,group:parent.group,
      lessons:[item.lesson],questions:confirmed.map(question=>question.id),levels:[...new Set(confirmed.map(question=>metadataFor(question).level))],
      estimatedMinutes:8,related:[parent.id],origin:'curadoria BBF · trilhas 1.1',version:'1.1'});
    parent.related.push(item.id);
    for(const question of confirmed) byQuestion.set(question.id,item.id);
  }
  const nodes=[...byId.values()];
  const order=validateGraph(nodes);
  const children=new Map();
  for(const node of nodes) {
    if(!node.parent) continue;
    const list=children.get(node.parent)??[];
    list.push(node.id); children.set(node.parent,list);
  }
  return {nodes,byId,byLesson,byQuestion,order,reasons,children,skillsByTopic};
}

export function pathTo(graph,id,{recommend=false}={}) {
  const seen=new Set();
  const walk=key=>{
    const node=graph.byId.get(key);
    if(!node||seen.has(key)) return;
    seen.add(key);
    for(const edge of [...node.required,...(recommend?node.recommended:[])]) walk(edge);
    if(node.parent&&recommend) walk(node.parent);
  };
  walk(id);
  return graph.order.filter(key=>key!==id&&seen.has(key)).map(key=>graph.byId.get(key));
}

export function relatedSkills(graph,id) {
  const node=graph.byId.get(id);
  if(!node) return [];
  return [...new Set([...node.related,...(graph.children.get(node.parent)??[])])]
    .filter(key=>key!==id).map(key=>graph.byId.get(key));
}
