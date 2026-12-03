import { esc, pageHeading } from '../ui.mjs';
import { disciplineLabel } from '../design.mjs';
import { mathText } from '../math.mjs';
import { normalize } from '../model.mjs';
import { catalogIndex, metadata, registerAttempt } from '../learning.mjs';
import { today } from '../study.mjs';
import { createEngine } from './core/engine.mjs';
import { model, safeId } from './core/config.mjs';
import { masteryStatus } from './mastery/model.mjs';
import { nextActions } from './recommendations/next.mjs';
import { chooseDiagnostic, diagnosticSummary } from './diagnostic/probe.mjs';
import { adaptiveItem } from './adaptive/select.mjs';
import { familyOf } from './mastery/model.mjs';
import { pathTo, relatedSkills } from './knowledge/graph.mjs';
import { dueCard, recall, reviewCard, validRetention } from './memory/fsrs.mjs';
import { generate, similarSeed, templates } from './assessment/templates.mjs';
import { objectiveOf, objectives, readiness } from './assessment/objectives.mjs';
import { simulateSchedules } from './forecasting/scenarios.mjs';
import { appendEvent, event } from './persistence/events.mjs';

const tabs=[['resumo','Resumo'],['mapa','Mapa'],['diagnostico','Diagnóstico'],['pratica','Prática adaptativa'],['memoria','Revisões FSRS'],['prova','Objetivo']];
const names={review:'Revisar',theory:'Estudar teoria',diagnostic:'Diagnosticar',practice:'Praticar',assessment:'Avaliar domínio',challenge:'Desafio'};
const pct=value=>value==null?'—':Math.round(value*100)+'%';
const textButton=(label,data,css='')=>'<button '+data+(css?' class="'+css+'"':'')+'>'+esc(label)+'</button>';
const lessonLink=key=>key?'<a class="button" href="#aulas/'+encodeURIComponent(key)+'">Ver aula</a>':'';
const questionLink=key=>key?'<a class="button" href="#questoes/item/'+encodeURIComponent(key)+'">Abrir questão</a>':'';
const titleOf=(graph,key)=>graph.byId.get(key)?.name??key;

export function attachIntelligence({state,view,notify,saveStudy}) {
  let tab='resumo';
  let mapSubject='';
  let selected='';
  let zoom=100;
  let query='';
  let diagnosticSubject='';
  let windowMinutes=45;
  let simulation=null;
  let revealing='';
  let selectedReview=null;
  let pan=null;
  let mapScroll={left:0,top:0};
  let mapCache=null;
  const timestamp=()=>Date.now();
  const id=()=>crypto.randomUUID();
  const log=(study,type,content,data={},session=null)=>appendEvent(study,event(id(),type,content,timestamp(),data,session));
  const sessionOf=()=>state.study.engineSession??null;
  const completeKey=()=>state.study.engineGoal??state.study.preferences?.goal??'ENEM';
  const getContext=(study=state.study)=>{
    const questions=state.questions;
    if(!mapCache||mapCache.groups!==state.data.groups) mapCache={groups:state.data.groups,index:catalogIndex(state.data.groups)};
    const metadataFor=question=>metadata(question,mapCache.index);
    return {questions,study,metadataFor,date:today(),...createEngine({groups:state.data.groups,questions,study,metadataFor,now:timestamp()})};
  };
  const years=profile=>profile.version==='local-1'?'Perfil local':profile.version.replace('-',' · ');
  const currentCards=study=>Object.entries(study.cards??{}).filter(([,card])=>dueCard(card,timestamp()));
  const contact=(value, fn)=> {
    if(!safeId(value)) throw Error('Identificador indisponível.');
    return fn(value);
  };

  function overview(info) {
    const {graph,assessment,study}=info;
    const due=currentCards(study).length;
    const actions=nextActions({...info,minutes:windowMinutes});
    const best=actions[0];
    const active=graph.nodes.filter(node=>['habilidade','microcompetência'].includes(node.kind)&&assessment.states.get(node.id)?.confidence>=model.calibrationGate).length;
    const next=best?'<div class="engine-feature"><p>'+disciplineLabel(best.subject)+'</p><h2>'+esc(titleOf(graph,best.skill))+'</h2><p>'+esc(best.reason)+'</p>'+
      '<div class="engine-actions">'+textButton(names[best.type], 'data-engine-action="'+esc(best.type)+'" data-skill="'+esc(best.skill)+'" data-lesson="'+esc(best.lesson)+'" data-question-id="'+esc(best.question)+'"','primary')+
      '<span>'+best.minutes+' min · '+best.evidence.independent+(best.evidence.independent===1?' evidência distinta':' evidências distintas')+'</span></div></div>':'<div class="engine-feature"><h2>Nenhuma recomendação cabe neste recorte</h2><p>Amplie o tempo disponível ou consulte o mapa.</p></div>';
    const alternatives=actions.slice(1,5).map(action=>'<li><div>'+disciplineLabel(action.subject)+'<strong>'+esc(titleOf(graph,action.skill))+'</strong><p>'+esc(action.reason)+'</p></div>'+
      textButton(names[action.type],'data-engine-action="'+action.type+'" data-skill="'+esc(action.skill)+'" data-lesson="'+esc(action.lesson)+'" data-question-id="'+esc(action.question)+'"')+'</li>').join('');
    return '<div class="engine-overview">'+next+'<div class="engine-numbers"><label class="file-label">Tempo disponível<select data-engine-minutes>'+[5,10,15,25,45,90].map(n=>'<option value="'+n+'" '+(n===windowMinutes?'selected':'')+'>'+n+' min</option>').join('')+'</select></label>'+
      '<p><strong>'+due+'</strong> revisões pendentes</p><p><strong>'+active+'</strong> habilidades com confiança suficiente</p>'+textButton('Comparar cargas horárias','data-engine-tab="prova"')+'</div></div>'+
      (alternatives?'<section class="engine-section"><h2>Outras atividades</h2><ul class="engine-actions-list">'+alternatives+'</ul></section>':'')+
      '<section class="engine-section"><h2>Replanejamento</h2><p>As respostas atualizam as recomendações. O cronograma muda quando você aplica uma prévia.</p><a class="button" href="#cronograma">Abrir cronograma</a></section>';
  }

  function map(info) {
    const {graph,assessment,study}=info;
    const subjects=graph.nodes.filter(node=>node.kind==='disciplina');
    const found=query.trim()?graph.nodes.filter(node=>(!mapSubject||node.subject===mapSubject)&&normalize(node.name).includes(normalize(query.trim()))).filter(node=>['subassunto','habilidade','microcompetência'].includes(node.kind)).slice(0,35):[];
    const entry=graph.byId.get(selected)??found[0]??graph.nodes.find(node=>node.kind==='habilidade'&&node.questions.length&&(!mapSubject||node.subject===mapSubject));
    const statusOf=node=>masteryStatus(assessment.states.get(node.id),{blocked:node.required.some(key=>(assessment.states.get(key)?.p??.5)<.63),
      due:node.questions.some(key=>study.cards?.[key]&&dueCard(study.cards[key],timestamp()))});
    const button=node=>'<button class="map-node" data-map-select="'+esc(node.id)+'" aria-pressed="'+(entry?.id===node.id)+'"><span>'+esc(node.name)+'</span><small>'+esc(statusOf(node))+'</small></button>';
    const branch=(key,level=0)=>{
      const node=graph.byId.get(key);
      const edges=graph.children.get(key)??[];
      if(!node||mapSubject&&node.subject!==mapSubject) return '';
      if(!edges.length)return button(node);
      const contains=entry&&(entry.id===key||[entry.parent,graph.byId.get(entry.parent)?.parent,graph.byId.get(graph.byId.get(entry.parent)?.parent)?.parent].includes(key));
      return '<details '+(level<1||contains?'open':'')+'><summary>'+esc(node.name)+' <small>'+edges.length+'</small></summary>'+
        (level>1?button(node):'')+'<div class="map-branch">'+edges.map(id=>branch(id,level+1)).join('')+'</div></details>';
    };
    const row=entry?assessment.states.get(entry.id):null;
    const ancestors=entry?pathTo(graph,entry.id,{recommend:true}):[];
    const displayed=ancestors.filter(node=>node.kind==='assunto'||entry?.required.includes(node.id)).slice(-7);
    const graphContext=entry&&'<div class="map-detail"><p class="engine-eyebrow">'+disciplineLabel(entry.subject)+' · '+esc(entry.kind)+'</p><h2>'+esc(entry.name)+'</h2><p>'+esc(entry.description)+'</p><dl class="engine-stat-line"><div><dt>Domínio estimado</dt><dd>'+pct(row?.p)+'</dd></div><div><dt>Confiança</dt><dd>'+pct(row?.confidence)+'</dd></div><div><dt>Itens distintos</dt><dd>'+(row?.independent??0)+'</dd></div></dl>'+
      '<p>'+esc(statusOf(entry))+(row?' · '+row.attempts+' tentativas · retenção estimada '+pct(row.retention):'')+'</p>'+
      (row?.series.length?'<div class="engine-spark" aria-label="Evolução do domínio">'+row.series.map(point=>'<progress max="1" value="'+point.p+'" aria-label="'+pct(point.p)+'"></progress>').join('')+'</div>':'')+
      (displayed.length?'<h3>Dependências e caminhos</h3><ol class="map-edges">'+displayed.map(node=>'<li>'+button(node)+'<p>'+esc(graph.reasons.get(entry.id+'|'+node.id)??'Tópico na trilha de preparação.')+'</p></li>').join('')+'</ol>':'')+
      '<h3>Relacionadas</h3><div class="map-related">'+relatedSkills(graph,entry.id).slice(0,4).map(button).join('')+'</div><div class="engine-actions">'+lessonLink(entry.lessons[0])+(entry.questions.length?textButton('Praticar esta habilidade','data-engine-action="practice" data-skill="'+esc(entry.id)+'"','primary'):'')+'</div></div>';
    return '<div class="map-controls"><label class="file-label">Buscar habilidade<input data-engine-query type="search" value="'+esc(query)+'" placeholder="Ex.: funções"></label>'+
      '<label class="file-label">Disciplina<select data-engine-subject><option value="">Todas</option>'+subjects.map(node=>'<option '+(mapSubject===node.subject?'selected ':'')+'>'+esc(node.subject)+'</option>').join('')+'</select></label>'+
      '<div class="actions"><button data-map-zoom="-10" aria-label="Reduzir zoom">−</button><span>'+zoom+'%</span><button data-map-zoom="10" aria-label="Aumentar zoom">+</button></div></div>'+
      '<div class="knowledge-layout"><section class="knowledge-canvas" tabindex="0" aria-label="Grafo e árvore de conhecimento"><div class="knowledge-tree" data-scale="'+zoom+'">'+
      (found.length?found.map(button).join(''):query.trim()?'<p>Nenhum resultado.</p>':subjects.map(node=>branch(node.id)).join(''))+'</div></section><section class="knowledge-detail">'+(graphContext||'<p>Carregue o acervo para visualizar as habilidades.</p>')+'</section></div>';
  }

  function itemFor(info,session) {
    if(session?.kind==='generated') {
      try { return {item:generate(session.template,session.seed),skill:templates.find(t=>t.id===session.template)?.skill}; } catch { return {}; }
    }
    if(session?.kind==='diagnostic') {
      if(session.finished) return {};
      if(session.last && session.item) {
        return {item:info.questions.find(item=>item.id===session.item),skill:info.graph.byQuestion.get(session.item)};
      }
      const next=chooseDiagnostic({...info,session,subject:session.subject});
      return {item:next.question,skill:next.skill,reason:next.reason};
    }
    if(session?.kind==='adaptive') {
      if(session.item) {
        const item=info.questions.find(item=>item.id===session.item);
        if(item) return {item,skill:info.graph.byQuestion.get(item.id)};
      }
      const direct=adaptiveItem(info.graph,info.questions,info.assessment,info.metadataFor,{skill:session.skill,offset:session.offset??0,
        recent:session.answers?.map(row=>row.id),families:session.answers?.map(row=>row.family),novelOnly:session.equivalent});
      const pick=direct.item??(session.equivalent?null:adaptiveItem(info.graph,info.questions,info.assessment,info.metadataFor,{offset:session.offset,recent:session.answers?.map(row=>row.id),families:session.answers?.map(row=>row.family)}).item);
      return {item:pick,skill:pick&&info.graph.byQuestion.get(pick.id),level:direct.level,reason:session.equivalent&&!pick?'Não há um equivalente inédito cadastrado para esta habilidade.':undefined};
    }
    return {};
  }

  function sessionView(info,diagnose) {
    const session=sessionOf();
    const active=diagnose?session?.kind==='diagnostic':session&&session.kind!=='diagnostic';
    if(!active) {
      const subjects=info.graph.nodes.filter(node=>node.kind==='disciplina');
      return diagnose?'<div class="engine-section"><h2>Avaliação diagnóstica</h2><p>O BBF seleciona até dez questões diferentes. Erros orientam a investigação e exigem evidência complementar.</p><label class="file-label">Disciplina<select data-diagnostic-subject><option value="">Todas</option>'+subjects.map(node=>'<option '+(diagnosticSubject===node.subject?'selected ':'')+'>'+esc(node.subject)+'</option>').join('')+'</select></label>'+
        textButton('Iniciar diagnóstico','data-engine-start="diagnostic"','primary')+'</div>':
        '<div class="engine-section"><h2>Estude em sequência</h2><p>A dificuldade e a seleção acompanham as respostas registradas.</p>'+textButton('Iniciar prática adaptativa','data-engine-start="adaptive"','primary')+'</div>'+templatePicker();
    }
    const {item,skill,reason}=itemFor(info,session);
    const done=session.answers?.filter(row=>!row.skip).length??0;
    const close=textButton('Encerrar sessão','data-engine-end');
    if(session.paused) return '<div class="engine-section"><h2>Sessão pausada</h2><p>'+done+' itens respondidos nesta sessão.</p><div class="engine-actions">'+textButton('Retomar sessão','data-engine-pause','primary')+close+'</div></div>';
    if(!item||session.finished) {
      return '<section class="engine-section"><h2>'+(diagnose?'Resultado do diagnóstico':'Prática concluída')+'</h2><p>'+esc(reason??diagnosticSummary(session.answers??[]))+'</p><p>'+done+' respostas · '+(session.answers??[]).filter(row=>row.correct).length+' acertos</p>'+
        '<div class="engine-actions">'+textButton('Ver mapa','data-engine-tab="mapa"')+textButton('Nova sessão','data-engine-start="'+(diagnose?'diagnostic':'adaptive')+'"','primary')+close+'</div></section>';
    }
    const answer=session.last?.content===item.id?session.last:null;
    const infoNode=info.graph.byId.get(skill);
    const seenHints=(session.hintItem===item.id?session.hints:0)??0;
    const possible=item.errors?.[answer?.choice];
    const title=diagnose?'Diagnóstico · item '+Math.min(done+Number(!answer),model.maximumDiagnostic):'Prática · nível '+(item.nivel??info.metadataFor(item).level??2);
    const feedback=answer?'<div class="answer" role="status"><strong>'+(answer.correct?'Correta':'Resposta incorreta')+'</strong>'+(!answer.correct&&possible?.detail?'<p>Hipótese: '+esc(possible.detail)+'</p>':'')+
      (!answer.correct&&!possible?.detail?'<p>Este item não tem um distractor anotado. Um erro isolado é evidência insuficiente para identificar a causa.</p>':'')+(item.explicacao?'<details data-engine-solution="'+esc(item.id)+'"><summary>Ver resolução comentada</summary><p>'+mathText(item.explicacao)+'</p></details>':'')+'</div>':'';
    return '<div class="engine-session-head"><div><h2>'+esc(title)+'</h2><p>'+esc(reason??(infoNode?.name||'Questão procedural'))+'</p></div><div class="actions">'+textButton('Pausar','data-engine-pause')+close+'</div></div>'+
      '<section class="engine-exercise"><p>'+disciplineLabel(item.subject??infoNode?.subject??info.metadataFor(item).subject)+' <small>'+esc(item.origem)+'</small></p><h3>'+mathText(item.enunciado)+'</h3>'+
      '<form id="engine-answer" data-item="'+esc(item.id)+'">'+item.alternativas.map((value,i)=>'<label class="option"><input name="choice" type="radio" required value="'+i+'" '+(answer?'disabled ':'')+(answer?.choice===i?'checked':'')+'><span>'+String.fromCharCode(65+i)+'. '+mathText(value)+'</span></label>').join('')+
      (!answer?'<button class="primary">Responder</button>':'')+'</form>'+feedback+
      (!diagnose&&item.hints?.length?'<ol class="engine-hints">'+item.hints.slice(0,seenHints).map(hint=>'<li>'+esc(hint)+'</li>').join('')+'</ol><div class="engine-actions">'+
        (seenHints<item.hints.length?textButton('Dica '+(seenHints+1),'data-engine-hint'):'')+
        (item.concept?'<details><summary>Revisar conceito</summary><p>'+esc(item.concept)+'</p></details>':'')+
        (!answer?'<details data-engine-solution="'+esc(item.id)+'"><summary>Ver exemplo resolvido</summary><p>'+mathText(item.explicacao)+'</p></details>':'')+'</div>':'')+
      '<div class="engine-actions">'+(answer?textButton(session.kind==='generated'?'Resolver semelhante':'Continuar','data-engine-next','primary'):'')+
      (!diagnose&&session.kind==='adaptive'?textButton('Reduzir dificuldade','data-engine-level="-1"')+textButton('Aumentar dificuldade','data-engine-level="1"'):'')+
      (!diagnose?lessonLink(infoNode?.lessons[0])+textButton('Adicionar à revisão','data-engine-queue'):'')+
      (infoNode?.required.length?lessonLink(info.graph.byId.get(infoNode.required[0])?.lessons[0]):'')+'</div></section>'+
      (!diagnose?templatePicker():'');
  }

  function templatePicker() {
    return '<form class="engine-template engine-section" id="engine-template"><h2>Prática procedural</h2><label class="file-label">Família<select name="template">'+templates.map(row=>'<option value="'+esc(row.id)+'">'+esc(row.subject+' · '+row.id.replaceAll('-',' '))+'</option>').join('')+'</select></label><button>Gerar questão</button></form>';
  }

  function memory(info) {
    const cards=info.study.cards??{};
    const items=info.study.memoryItems??{};
    const candidates=currentCards(info.study).sort((a,b)=>(a[1].dueAt??0)-(b[1].dueAt??0));
    const [key,card]=candidates.find(([id])=>id===selectedReview)??candidates[0]??[];
    const item=items[key];
    const question=info.questions.find(row=>row.id===key);
    let procedural=null;
    if(item?.template) { try { procedural=generate(item.template,item.seed); } catch {} }
    const probability=card?recall(card,timestamp()):null;
    const concept=item?.front||procedural?.enunciado||question?.enunciado||'';
    return '<div class="engine-section"><h2>Revisão espaçada</h2><label class="file-label">Retenção desejada<select data-engine-retention>'+[75,80,85,90,92,95,97].map(n=>'<option value="'+n+'" '+(n===Math.round(validRetention(info.study.retention)*100)?'selected ':'')+'>'+n+'%</option>').join('')+'</select></label><p>A meta vale para os próximos reagendamentos. '+Object.values(cards).filter(row=>row.fsrs).length+' cartões com parâmetros FSRS.</p></div>'+
      (card?'<article class="engine-exercise"><p>'+candidates.length+' revisões disponíveis · Recuperabilidade '+pct(probability)+'</p><h3>'+mathText(concept||'Conteúdo vinculado')+'</h3>'+
        (question||procedural?'<p>Para confirmar transferência, resolva uma questão inédita da mesma habilidade.</p>'+textButton('Resolver equivalente','data-engine-equivalent="'+esc(key)+'"'):'')+
        '<details><summary>Mostrar referência e avaliar</summary><p>'+mathText(item?.back||procedural?.explicacao||question?.explicacao||'Avalie a lembrança do conteúdo.')+'</p><div class="actions">'+
        [['again','Repetir'],['hard','Difícil'],['good','Bom'],['easy','Fácil']].map(([value,label])=>textButton(label,'data-engine-rate="'+value+'" data-card-id="'+esc(key)+'"')).join('')+'</div></details></article>':'<p class="engine-empty">Nenhuma revisão disponível agora.</p>')+
      '<form class="engine-section" id="memory-create"><h2>Novo cartão</h2><div class="form-grid"><label class="file-label">Tipo<select name="kind"><option value="fact">Flashcard</option><option value="formula">Fórmula</option><option value="concept">Conceito</option></select></label><label class="file-label">Pergunta<input name="front" maxlength="180" required></label></div><label class="file-label">Resposta<textarea name="back" maxlength="600" required></textarea></label><button>Criar cartão</button></form>';
  }

  function objective(info) {
    const profile=objectiveOf(completeKey());
    const rows=readiness(info.graph,info.assessment,info.study,state.progress);
    const completed=info.study.exams?.length??0;
    return '<div class="engine-section"><h2>Preparação para a prova</h2><label class="file-label">Objetivo da análise<select data-engine-goal>'+objectives.map(item=>'<option '+(item.id===profile.id?'selected ':'')+'>'+item.id+'</option>').join('')+'</select></label><p>'+years(profile)+
      (profile.source?' · <a href="'+profile.source+'" target="_blank" rel="noopener">Consultar fonte</a>':'')+'</p><p>A cobertura abaixo se refere ao acervo BBF. A associação item a item ao edital ainda está pendente.</p></div>'+
      '<div class="table-scroll"><table class="data-table"><thead><tr>'+['Disciplina','Habilidades','Estudadas','Sem evidência','Em desenvolvimento','Dominadas'].map(label=>'<th scope="col">'+label+'</th>').join('')+'</tr></thead><tbody>'+
      rows.map(row=>'<tr><th scope="row">'+disciplineLabel(row.name)+'</th><td>'+row.total+'</td><td>'+row.studied+'</td><td>'+row.unassessed+'</td><td>'+row.developing+'</td><td>'+row.mastered+'</td></tr>').join('')+'</tbody></table></div>'+
      '<section class="engine-section"><h2>Simulados</h2><p>'+completed+(completed===1?' simulado concluído.':' simulados concluídos.')+'</p><a class="button" href="#simulados">Abrir histórico</a></section>'+
      '<section class="engine-section"><h2>Comparar cenários semanais</h2><p>Simula os mesmos conteúdos, folgas e compromissos em cada carga. A projeção indica tempo de cobertura de aulas.</p>'+textButton('Simular 10 h, 15 h e 20 h','data-engine-simulate','primary')+
      (simulation?'<div class="table-scroll"><table class="data-table"><thead><tr><th>Carga</th><th>Estudo</th><th>Aulas</th><th>Revisões</th><th>Cobertura projetada</th></tr></thead><tbody>'+
      simulation.map(row=>'<tr><th>'+row.hours+' h</th><td>'+row.minutes+' min</td><td>'+row.lessons+'</td><td>'+row.reviews+'</td><td>'+(row.weeks==null?'Sem estimativa':row.weeks+' semanas')+'</td></tr>').join('')+'</tbody></table></div>':'')+'</section>';
  }

  function show() {
    const info=getContext();
    const active=sessionOf();
    const section=tab==='mapa'?map(info):tab==='diagnostico'?sessionView(info,true):tab==='pratica'?sessionView(info,false):tab==='memoria'?memory(info):tab==='prova'?objective(info):overview(info);
    const resume=active&&!active.finished?textButton('Abrir sessão','data-engine-tab="'+(active.kind==='diagnostic'?'diagnostico':'pratica')+'"'):'';
    view.innerHTML=pageHeading('Inteligência','Domínio, prática e prioridades de estudo',resume)+
      '<div class="engine-tabs" aria-label="Seções de inteligência">'+tabs.map(([key,label])=>textButton(label,'data-engine-tab="'+key+'" aria-pressed="'+(key===tab)+'"')).join('')+'</div>'+
      '<div class="engine-main" data-engine-panel>'+section+'</div>';
    const canvas=view.querySelector('.knowledge-canvas');
    if(canvas) {
      canvas.querySelector('.knowledge-tree').style.zoom=String(zoom/100);
      canvas.scrollLeft=mapScroll.left; canvas.scrollTop=mapScroll.top;
    }
  }

  const remember=()=>{const el=view.querySelector('.knowledge-canvas');if(el)mapScroll={left:el.scrollLeft,top:el.scrollTop};};
  const update=async(fn)=>{await saveStudy(fn);show();};
  function fresh(kind,extra={}) { return {id:id(),kind,answers:[],offset:0,paused:false,finished:false,...extra}; }

  async function click(button) {
    const d=button.dataset;
    if(d.engineTab) { remember(); tab=d.engineTab; show(); view.querySelector('[data-engine-tab="'+tab+'"]')?.focus(); return; }
    if(d.mapSelect) {remember();selected=d.mapSelect;show();return;}
    if(d.mapZoom) {remember();zoom=Math.max(70,Math.min(155,zoom+Number(d.mapZoom)));show();return;}
    if(d.engineStart) {
      tab=d.engineStart==='diagnostic'?'diagnostico':'pratica';
      return update(study=>({...study,engineSession:fresh(d.engineStart,{subject:diagnosticSubject})}));
    }
    if(d.engineAction) {
      if(d.engineAction==='theory'&&d.lesson) {location.hash='aulas/'+encodeURIComponent(d.lesson);return;}
      if(d.engineAction==='review') {selectedReview=d.questionId;tab='memoria';show();return;}
      const kind=d.engineAction==='diagnostic'?'diagnostic':'adaptive';
      tab=kind==='diagnostic'?'diagnostico':'pratica';
      const subject=getContext().graph.byId.get(d.skill)?.subject;
      return update(study=>({...study,engineSession:fresh(kind,{skill:d.skill,subject,item:kind==='adaptive'?d.questionId:undefined})}));
    }
    if('engineSimulate' in d) { simulation=simulateSchedules({...getContext(),groups:state.data.groups,progress:state.progress});show();return; }
    if(d.engineRate) {
      return update(study=>{
        const card=study.cards[d.cardId];
        if(!card||!dueCard(card,timestamp())) return study;
        const next=reviewCard(card,d.engineRate,timestamp(),study.retention);
        return log({...study,cards:{...study.cards,[d.cardId]:next}},'review_completed',d.cardId,{grade:d.engineRate});
      });
    }
    if(d.engineEquivalent) {
      const memoryItem=state.study.memoryItems?.[d.engineEquivalent];
      const info=getContext();
      tab='pratica';
      if(memoryItem?.template) return update(study=>({...study,engineSession:fresh('generated',{template:memoryItem.template,seed:similarSeed(memoryItem.seed)})}));
      const skill=info.graph.byQuestion.get(d.engineEquivalent);
      return update(study=>({...study,engineSession:fresh('adaptive',{skill,equivalent:true,answers:[{id:d.engineEquivalent,family:familyOf(info.questions.find(row=>row.id===d.engineEquivalent)),skip:true}]})}));
    }
    const session=sessionOf();
    if(!session) return;
    if('enginePause' in d) return update(study=>({...study,engineSession:{...session,paused:!session.paused}}));
    if('engineEnd' in d) return update(study=>log({...study,engineSession:null},session.kind==='diagnostic'?'diagnostic_completed':'study_session_completed',session.kind,{count:session.answers.length},session.id));
    if('engineNext' in d||d.engineLevel) {
      return update(study=>{
        const finished=session.kind==='diagnostic'&&!chooseDiagnostic({...getContext(study),session,subject:session.subject}).question;
        const done={...session,item:null,last:null,hintItem:null,hints:0,revealed:null,finished,
          offset:Math.max(-5,Math.min(5,(session.offset??0)+(Number(d.engineLevel)||0)))};
        if(session.kind==='generated') done.seed=similarSeed(session.seed);
        const next={...study,engineSession:done};
        return finished?log(next,'diagnostic_completed','diagnostic',{count:session.answers.length},session.id):next;
      });
    }
    if('engineHint' in d||'engineQueue' in d) {
      const {item}=itemFor(getContext(),session);
      if(!item) return;
      if('engineHint' in d) return update(study=>{
        const hints=Math.min(4,(session.hintItem===item.id?session.hints??0:0)+1);
        return log({...study,engineSession:{...session,hintItem:item.id,hints}},'hint_requested',item.id,{hint:hints},session.id);
      });
      const itemData=session.kind==='generated'?{template:session.template,seed:session.seed,front:item.enunciado,back:item.explicacao,kind:'problem'}:undefined;
      await update(study=>({...study,memoryItems:itemData?{...study.memoryItems,[item.id]:itemData}:study.memoryItems,
        cards:{...study.cards,[item.id]:study.cards[item.id]??{kind:'problem',due:today(),interval:1,repetitions:0,lapses:0,ease:2.5}}}));
      notify('Adicionada à revisão.');
    }
  }

  const guard=fn=>async event=>{try {await fn(event);}catch(error){notify(error.message);}};
  view.addEventListener('click',guard(async event=>{
    if(state.area!=='inteligencia') return;
    const button=event.target.closest('button');
    if(button) await click(button);
  }));
  view.addEventListener('submit',guard(async e=>{
    if(state.area!=='inteligencia') return;
    const form=e.target;
    const data=new FormData(form);
    e.preventDefault();
    if(form.id==='engine-template') return update(study=>({...study,engineSession:fresh('generated',{template:String(data.get('template')),seed:crypto.getRandomValues(new Uint32Array(1))[0]})}));
    if(form.id==='memory-create') {
      const key='memory:'+id();
      const front=String(data.get('front')).trim().slice(0,180);
      const back=String(data.get('back')).trim().slice(0,600);
      const kind=String(data.get('kind'));
      if(!front||!back||!['fact','formula','concept'].includes(kind)) throw Error('Informe frente e verso do cartão.');
      return update(study=>({...study,memoryItems:{...study.memoryItems,[key]:{front,back,kind}},cards:{...study.cards,[key]:{kind,due:today(),interval:1,repetitions:0,lapses:0,ease:2.5}}}));
    }
    if(form.id!=='engine-answer') return;
    const session=sessionOf();
    const info=getContext();
    const {item,skill}=itemFor(info,session);
    if(!session||!item||session.last?.content===item.id||item.id!==form.dataset.item||!data.has('choice')) return;
    const choice=Number(data.get('choice'));
    e.submitter.disabled=true;
    const attempt=id(), at=timestamp(), correct=choice===item.gabarito;
    const revealed=Boolean(view.querySelector('details[data-engine-solution][open]'));
    await update(study=>{
      if(study.engineSession?.id!==session.id||study.engineSession.last?.content===item.id) return study;
      const entries=[...session.answers,{id:item.id,skill,family:familyOf(item),correct}].slice(-120);
      const next=registerAttempt(study,item,choice,today(),attempt,null,session.id);
      const evidence={correct,choice,skill,level:item.nivel??info.metadataFor(item).level,family:familyOf(item),assisted:session.hintItem===item.id,revealed:revealed||session.revealed===item.id};
      const withEvent=appendEvent({...next,engineSession:{...session,answers:entries,last:{content:item.id,choice,correct},item:item.id}},
        event(attempt,'question_answered',item.id,at,evidence,session.id));
      if(!correct&&session.kind==='generated') withEvent.memoryItems={...withEvent.memoryItems,[item.id]:{kind:'problem',template:session.template,seed:session.seed,front:item.enunciado,back:item.explicacao}};
      return withEvent;
    });
  }));
  view.addEventListener('change',guard(async e=>{
    if(state.area!=='inteligencia') return;
    const input=e.target;
    if(input.matches('[data-engine-subject]')) {mapSubject=input.value;selected='';show();}
    if(input.matches('[data-engine-query]')) {query=input.value;selected='';show();}
    if(input.matches('[data-engine-minutes]')) {windowMinutes=Number(input.value);show();}
    if(input.matches('[data-diagnostic-subject]')) diagnosticSubject=input.value;
    if(input.matches('[data-engine-goal]')) await update(study=>({...study,engineGoal:input.value}));
    if(input.matches('[data-engine-retention]')) await update(study=>({...study,retention:validRetention(Number(input.value)/100)}));
  }));
  view.addEventListener('toggle',guard(async e=>{
    const details=e.target;
    if(state.area!=='inteligencia'||!details.open||!details.dataset.engineSolution||revealing===details.dataset.engineSolution) return;
    const key=details.dataset.engineSolution;
    revealing=key;
    try {
      await contact(key,content=>saveStudy(study=>{
        const session=study.engineSession;
        if(!session||session.revealed===content) return study;
        return log({...study,engineSession:{...session,revealed:content}},'solution_viewed',content,{},session.id);
      }));
    } finally { revealing=''; }
  }),true);
  view.addEventListener('pointerdown',event=>{
    const canvas=event.target.closest('.knowledge-canvas');
    if(!canvas||event.target.closest('button,summary,input,select')||event.pointerType==='touch') return;
    pan={canvas,x:event.clientX,y:event.clientY,left:canvas.scrollLeft,top:canvas.scrollTop};
    canvas.setPointerCapture(event.pointerId);
  });
  view.addEventListener('pointermove',event=>{
    if(!pan) return;
    pan.canvas.scrollLeft=pan.left+pan.x-event.clientX;
    pan.canvas.scrollTop=pan.top+pan.y-event.clientY;
  });
  for(const type of ['pointerup','pointercancel']) view.addEventListener(type,()=>{if(pan){remember();pan=null;}});
  return {show};
}
