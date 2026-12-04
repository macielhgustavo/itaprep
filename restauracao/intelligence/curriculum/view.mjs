import { disciplineLabel } from '../../design.mjs';
import { catalogIndex, metadata } from '../../learning.mjs';
import { mathText } from '../../math.mjs';
import { addDays, today } from '../../study.mjs';
import { esc, pageHeading } from '../../ui.mjs';
import { createEngine } from '../core/engine.mjs';
import { dueCard, reviewCard } from '../memory/fsrs.mjs';
import { appendEvent, event } from '../persistence/events.mjs';
import { lessons, officialENEM, subjects } from './content.mjs';
import { curriculum, evidenceProfile, learningPath } from './graph.mjs';
import { labState, renderLab, renderPlot } from './labs.mjs';
import { exercise, families, grade, nextSeed } from './practice.mjs';

const byLesson=new Map(lessons.map(lesson=>[lesson.id,lesson]));
const registry=new Map(families.map(family=>[family.id,family]));
const norm=value=>String(value).normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase().trim();
const href=(suffix,label,primary=false)=>'<a class="button'+(primary?' primary':'')+'" href="#curriculo'+suffix+'">'+esc(label)+'</a>';
const original=(key,label)=>'<a class="button" href="#aulas/'+encodeURIComponent(key)+'">'+esc(label)+'</a>';
const practiceUrl=(family,seed=0)=>'/pratica/'+family+'/'+seed;
const idSeed=()=>crypto.getRandomValues(new Uint32Array(1))[0];

export function attachCurriculum({state,view,saveStudy,notify}) {
  let tab='mapa', subject='', query='', roadmap=null, active=new Map(), busy=false;
  let queryState='';
  const resultOf=(study,kind,content)=>[...study.events].reverse().find(row=>row.type===kind&&row.content===content);
  const stamp=(study,type,content,data={},id=crypto.randomUUID())=>appendEvent(study,event(id,type,content,Date.now(),data));
  const suit=(value)=>subjects.find(row=>row.id===value)?.name??'';
  const intro=(text)=>pageHeading('Currículo',text,href('','Voltar ao currículo'));
  const fromHash=()=>location.hash.slice(1).split('/').slice(1);
  const availability=()=>state.study.preferences?.minutes?.reduce((sum,min)=>sum+min,0)??150;

  const localLessons=node=>state.data.groups.flatMap(group=>group.private?group.items:[]).filter(lesson=>lesson.curriculumNode===node.id);

  function privateLinks(node) {
    const found=localLessons(node);
    return found.length?'<section class="curr-panel"><h2>Aulas da biblioteca privada</h2><ul class="curr-list">'+found.map(lesson=>
      '<li><div><strong>'+esc(lesson.title)+'</strong><p>'+esc([lesson.course,lesson.teacher,lesson.duration].filter(Boolean).join(' · '))+'</p></div>'+
      original(lesson.key,'Assistir aula')+'</li>').join('')+'</ul></section>':'';
  }

  function findTopics() {
    return [...curriculum.nodes.values()].filter(node=>node.kind==='Assunto'&&(!subject||node.subject===subject)&&
      (!query||norm(node.name+' '+suit(node.subject)).includes(norm(query))||descendants(node.id).some(micro=>norm(micro.name).includes(norm(query)))));
  }

  function home(profile) {
    const panels=[
      ['mapa','Mapa curricular'],['plano','Plano até a prova'],['perfil','Meu aprendizado'],
    ];
    const tabs='<nav class="curr-tabs" aria-label="Currículo">'+panels.map(([key,label])=>'<button type="button" data-curr-tab="'+key+'" aria-pressed="'+(tab===key)+'">'+label+'</button>').join('')+'</nav>';
    return pageHeading('Currículo','Matemática, Física e Química', '<a class="button" href="#guiado">Estudo guiado</a>')+
      tabs+(tab==='plano'?roadmapView():tab==='perfil'?profileView(profile):mapView(profile));
  }

  function mapView(profile) {
    const topics=findTopics();
    const partial=topics.filter(node=>descendants(node.id).length||localLessons(node).length).length;
    return reviewQueue()+'<div class="curr-map-head"><label class="file-label">Buscar no currículo<input value="'+esc(query)+'" type="search" aria-label="Buscar no currículo" id="curr-search" placeholder="Ex.: função afim"></label>'+
      '<label class="file-label">Disciplina<select id="curr-subject" aria-label="Disciplina"><option value="">Todas</option>'+subjects.map(row=>'<option value="'+row.id+'" '+(subject===row.id?'selected':'')+'>'+esc(row.name)+'</option>').join('')+
      '</select></label></div><div id="curr-topics">'+topicList(topics,partial,profile)+'</div>';
  }

  function topicList(topics,partial,profile) {
    const filtered=topics.map(node=>{
      const children=descendants(node.id);
      const studied=children.filter(micro=>profile.get(micro.id)?.attempts).length;
      const local=localLessons(node).length;
      const native=children.reduce((sum,micro)=>sum+micro.nativeRefs.length,0);
      const context=curriculum.nodes.get(curriculum.nodes.get(node.parent).parent).name;
      return '<li><div>'+disciplineLabel(suit(node.subject))+'<h3>'+esc(node.name)+'</h3><p>'+esc(context)+'</p></div>'+
        '<span class="curr-state" data-ready="'+Boolean(children.length||local)+'">'+(native?native+' '+(native===1?'aula nativa':'aulas nativas'):local?local+' na biblioteca privada':children.length?'Trilha vinculada':'Cadastrado · aguardando conteúdo')+'</span>'+
        (children.length||local?href('/assunto/'+node.id,studied?'Retomar assunto':'Abrir assunto'):'')+'</li>';
    }).join('');
    return '<p class="curr-caption" role="status">'+topics.length+' assuntos · '+partial+' com trilha vinculada</p>'+(filtered?'<ul class="curr-list">'+filtered+'</ul>':'<p>Nenhum assunto encontrado.</p>');
  }

  function roadmapView() {
    const prefs=state.study.preferences;
    const targets='<option value="">Trilhas com aula nativa</option>'+curriculum.micro.filter(row=>row.nativeRefs.length).map(row=>'<option value="'+row.id+'" '+(roadmap?.target===row.id?'selected':'')+'>'+esc(row.name)+'</option>').join('');
    return '<div class="curr-grid"><form id="curr-roadmap" class="curr-panel"><h2>Planejar o currículo</h2><label class="file-label">Recorte<select name="target">'+targets+'</select></label>'+
      '<label class="file-label">Prova (opcional)<input type="date" name="deadline" value="'+esc(roadmap?.deadline??prefs?.examDate??'')+'"></label>'+
      '<label class="file-label">Minutos por semana<input type="number" min="1" max="5040" required name="budget" value="'+esc(roadmap?.budget??(availability()||150))+'"></label>'+
      '<label class="curr-check"><input type="checkbox" name="alternative" '+(roadmap?.alternative?'checked':'')+'> Pular pré-requisitos recomendados</label>'+
      '<button class="primary">Calcular percurso</button><p class="muted">A prévia usa as janelas por dia do cronograma, quando configuradas. Seus compromissos continuam no cronograma.</p></form>'+
      '<section class="curr-panel"><h2>Recorte inicial do ENEM</h2><p>Associação editorial com a matriz do Inep para as habilidades destas trilhas. A cobertura integral do edital e os pesos por prova estão fora deste recorte.</p><p><a target="_blank" rel="noopener" href="'+officialENEM+'">Matriz de referência do Inep</a></p>'+
      (roadmap?renderRoadmap(roadmap.result):'<p class="muted">Calcule o percurso para ver a ordem das atividades, os marcos mensais e o que ficou sem encaixe.</p>')+'</section></div>';
  }

  function renderRoadmap(result) {
    const rows=(result.ready.length?result.ready:result.output).map(item=>{
      const node=curriculum.nodes.get(item.skill);
      const entry=item.type==='Aula e laboratório'?href('/aula/'+item.ref,'Abrir aula'):item.type==='Fundamento no BBF'?original(item.ref,'Ver aula vinculada'):href(practiceUrl(item.ref,item.seed??0),item.type==='Revisão FSRS'?'Abrir revisão':'Praticar');
      return '<li><div><strong>'+esc(item.type+' · '+node.name)+'</strong><p>'+item.minutes+' min'+(item.date?' · '+esc(item.date.split('-').reverse().join('/')):'')+'</p></div>'+entry+'</li>';
    }).join('');
    return '<p><strong>'+result.elapsed+'</strong> de '+result.total+' minutos distribuídos</p>'+
      (result.unplaced?'<p role="status">'+result.unplaced+' etapas ficaram sem espaço na janela escolhida.</p>':'')+
      (result.blockers.length?'<p>'+result.blockers.length+' fundamentos aguardam conteúdo validado.</p>':'')+
      (result.levels.length?'<ul>'+result.levels.map(row=>'<li>'+esc(row.month)+' · '+row.minutes+' min</li>').join('')+'</ul>':'')+
      '<ol class="curr-list">'+rows+'</ol>';
  }

  function profileView(profile) {
    return '<ul class="curr-list">'+curriculum.micro.map(node=>{
      const row=profile.get(node.id);
      return '<li><div>'+disciplineLabel(suit(node.subject))+'<h3>'+esc(node.name)+'</h3><p>'+row.attempts+' tentativas nativas · '+row.families+' famílias demonstradas'+
        (row.retained?' · Evidência espaçada observada':'')+'</p></div><span class="curr-state">'+esc(row.state)+'</span>'+href('/habilidade/'+node.id,'Ver evidências')+'</li>';
    }).join('')+'</ul>';
  }

  function reviewQueue() {
    const rows=Object.entries(state.study.curriculumCards??{}).filter(([id,card])=>registry.has(id)&&dueCard(card,Date.now()));
    if(!rows.length) return '';
    return '<section class="curr-panel curr-reviews"><h2>Revisões curriculares</h2><ul>'+rows.map(([id,card])=>'<li>'+esc(curriculum.nodes.get(registry.get(id).skill).name)+
      href(practiceUrl(id,card.seed), 'Iniciar revisão')+'</li>').join('')+'</ul></section>';
  }

  function skillPage(node,profile) {
    const row=profile.get(node.id);
    const related=[...node.required.map(id=>[id,'Obrigatório']),...node.recommended.map(id=>[id,'Recomendado'])];
    return intro(node.name)+'<div class="curr-grid"><section class="curr-panel">'+disciplineLabel(suit(node.subject))+
      '<h2>'+esc(node.name)+'</h2><p>'+mathText(node.description)+'</p><h3>Exemplo</h3><p>'+mathText(node.examples[0])+'</p>'+
      '<div class="actions">'+node.nativeRefs.map(id=>href('/aula/'+id,'Aula e laboratório',true)).join('')+
      node.templateRefs.map(id=>href(practiceUrl(id),registry.get(id).kind==='direta'?'Aplicação direta':'Problema de transferência')).join('')+
      node.lessonRefs.map(key=>original(key,'Ver aula vinculada')).join('')+'</div></section>'+
      '<aside class="curr-panel"><h2>Evidências de aprendizagem</h2><p><strong>'+esc(row.state)+'</strong></p><p>'+row.attempts+' tentativas nativas · '+node.questionRefs.length+' questões vinculadas no banco.</p>'+
      (related.length?'<h3>Pré-requisitos</h3><ul>'+related.map(([id,level])=>'<li>'+href('/habilidade/'+id,curriculum.nodes.get(id).name)+' <small>'+level+'</small></li>').join('')+'</ul>':'')+
      '<p class="muted">A evidência de consistência exige aplicação direta e transferência sem ajuda, com uma nova resposta após pelo menos sete dias.</p></aside></div>'+privateLinks(node);
  }

  function renderLesson(lesson) {
    const completed=resultOf(state.study,'lesson_completed','curr:lesson:'+lesson.id);
    const checkpoints=state.study.events.some(row=>row.type==='question_answered'&&row.data.correct&&row.data.family===lesson.id+'-direta');
    return intro('Aula nativa · '+lesson.minutes+' min estimados')+
      '<article class="curr-lesson"><h2>'+esc(lesson.title)+'</h2>'+lesson.blocks.map(block=>{
        if(block.type==='lab') return renderLab(block.id);
        if(block.type==='checkpoint') return '<section class="curr-block"><h3>Verificação · '+esc(block.title)+'</h3>'+href(practiceUrl(block.family),'Resolver verificação',true)+'</section>';
        return '<section class="curr-block" data-block-type="'+esc(block.type)+'"><h3>'+esc(block.title)+'</h3><p>'+mathText(block.body)+'</p></section>';
      }).join('')+
      '<div class="actions">'+(completed?'<p>Concluída neste dispositivo.</p>':checkpoints?'<button class="primary" data-curr-complete="'+lesson.id+'" type="button">Concluir aula nativa</button>':
        '<p class="muted">A verificação precisa estar correta para concluir a aula.</p>')+href(practiceUrl(lesson.id+'-transferencia'),'Praticar transferência')+'<a class="button" href="#guiado">Voltar ao estudo guiado</a></div></article>';
  }

  function workspace(row,seed) {
    const item=exercise(row.id,seed);
    const existing=resultOf(state.study,'question_answered',item.id);
    const hints=active.get(item.id)??Number(Boolean(resultOf(state.study,'hint_requested',item.id)));
    const card=state.study.curriculumCards?.[row.id];
    const due=Boolean(card?.seed===seed&&dueCard(card,Date.now()));
    const draft=state.study.drafts[item.id]??'';
    const id=lessons.find(lesson=>lesson.skill===row.skill)?.id;
    const feedback=existing?'<div class="curr-feedback" role="status"><strong>'+(existing.data.correct?'Correta':'Incorreta')+'</strong><p>'+mathText(item.solution)+'</p>'+
      '<p>Resposta: <b>'+esc(item.formatted+(row.unit?' '+row.unit:''))+'</b></p></div>':'';
    return intro((row.kind==='direta'?'Aplicação direta':'Transferência')+(due?' · Revisão vencida':''))+
      '<div class="curr-grid"><article class="curr-panel"><h2>'+esc(curriculum.nodes.get(row.skill).name)+'</h2><p class="curr-prompt">'+mathText(item.prompt)+'</p>'+
      '<form id="curr-answer" data-family="'+row.id+'" data-seed="'+seed+'"><label class="file-label">Resposta'+(row.unit?' em '+esc(row.unit):'')+
      '<input name="answer" aria-label="Resposta" type="text" inputmode="text" autocomplete="off" maxlength="40" placeholder="Ex.: 3/2 ou 1,5" required '+(existing?'disabled':'')+'></label>'+
      (!existing?'<div class="actions"><button class="primary">Corrigir resposta</button><button data-curr-hint="'+esc(item.id)+'" type="button">Dica</button></div><div class="curr-keys" aria-label="Teclado de símbolos">'+
        [',','/','−',...(row.unit?[]:['%'])].map(symbol=>'<button type="button" aria-label="Inserir '+symbol+'" data-curr-key="'+symbol+'">'+symbol+'</button>').join('')+'</div>':'')+'</form>'+
      (hints?'<p class="curr-hint">'+esc(row.hints[0])+'</p>':'')+feedback+
      (due&&existing?'<p>Como foi recuperar o raciocínio?</p><div class="actions">'+[['again','Repetir'],['hard','Difícil'],['good','Bom'],['easy','Fácil']]
        .map(([key,label])=>'<button type="button" data-curr-review="'+key+'" data-family="'+row.id+'" data-seed="'+seed+'">'+label+'</button>').join('')+'</div>':'')+
      '<div class="actions">'+(existing?href(practiceUrl(row.id,nextSeed(row.id,state.study.events,idSeed())),'Nova variante'): '')+
        (row.kind==='direta'?href(practiceUrl(id+'-transferencia'),'Testar transferência'):href(practiceUrl(id+'-direta'),'Voltar à aplicação direta'))+'</div></article>'+
      '<aside class="curr-panel"><h2>Rascunho</h2><label class="sr-only" for="curr-draft">Rascunho desta questão</label><textarea id="curr-draft" maxlength="3000" rows="6" data-curr-draft="'+esc(item.id)+'">'+esc(draft)+'</textarea>'+
      '<div class="actions">'+href('/aula/'+id,'Voltar à aula e ao laboratório')+href('/habilidade/'+row.skill,'Ver fundamentos')+'</div></aside></div>';
  }

  function show() {
    const [route,param,seed]=fromHash();
    const profile=evidenceProfile(state.study);
    const node=curriculum.nodes.get(param);
    if(route==='assunto'&&node?.kind==='Assunto') {
      view.innerHTML=intro(node.name)+'<ul class="curr-list">'+descendants(node.id).map(micro=>'<li><div><h3>'+esc(micro.name)+'</h3><p>'+esc(profile.get(micro.id).state)+'</p></div>'+
        href('/habilidade/'+micro.id,'Abrir habilidade',true)+'</li>').join('')+'</ul>'+privateLinks(node);
    } else if(route==='habilidade'&&node?.kind==='Microcompetência') view.innerHTML=skillPage(node,profile);
    else if(route==='aula'&&byLesson.has(param)) view.innerHTML=renderLesson(byLesson.get(param));
    else if(route==='pratica'&&registry.has(param)&&/^\d{1,10}$/.test(seed??'')&&Number(seed)<=0xffffffff) view.innerHTML=workspace(registry.get(param),Number(seed));
    else view.innerHTML=home(profile);
  }

  async function run(operation) {
    if(busy) return;
    busy=true;
    try {await operation();}
    catch(error) {notify(error.message);}
    finally {busy=false;}
  }

  view.addEventListener('input',e=>{
    if(state.area!=='curriculo') return;
    const element=e.target;
    if(element.id==='curr-search') {
      query=element.value;
      if(queryState===query) return;
      queryState=query;
      const topics=findTopics();
      view.querySelector('#curr-topics').innerHTML=topicList(topics,topics.filter(node=>descendants(node.id).length||localLessons(node).length).length,evidenceProfile(state.study));
    }
    if(element.type==='range'&&element.closest('[data-curr-lab]')) {
      const panel=element.closest('[data-curr-lab]');
      const values=Object.fromEntries([...panel.querySelectorAll('input')].map(row=>[row.name,Number(row.value)]));
      const id=panel.dataset.currLab;
      panel.querySelector('[data-curr-plot]').innerHTML=renderPlot(id,values);
      panel.querySelector('[data-lab-result]').textContent=labState(id,values).summary;
      panel.querySelector('[data-value="'+element.name+'"]').textContent=element.value;
    }
  });

  view.addEventListener('change',e=>{
    if(state.area!=='curriculo') return;
    if(e.target.id==='curr-subject') {subject=e.target.value;show();}
    const draft=e.target.dataset.currDraft;
    if(draft) saveStudy(study=>({...study,drafts:{...study.drafts,[draft]:e.target.value.slice(0,3000)}})).catch(error=>notify(error.message));
  });

  view.addEventListener('click',e=>{
    if(state.area!=='curriculo') return;
    const button=e.target.closest('button');
    const data=button?.dataset;
    if(!data) return;
    if(data.currKey) {
      const field=view.querySelector('#curr-answer input');
      if(field) {
        field.setRangeText(data.currKey,field.selectionStart,field.selectionEnd,'end');
        field.focus();
      }
      return;
    }
    if(data.currTab) {tab=data.currTab;show();view.querySelector('[data-curr-tab="'+tab+'"]')?.focus();return;}
    if(data.currObservation) {
      return run(async()=>{
        await saveStudy(study=>stamp(study,'study_session_completed','curr:lab:'+data.currObservation));
        notify('Observação registrada.');
      });
    }
    if(data.currComplete) return run(async()=>{
      await saveStudy(study=>stamp(study,'lesson_completed','curr:lesson:'+data.currComplete,{},'curr:lesson:'+data.currComplete));
      show();
    });
    if(data.currHint) return run(async()=>{
      active.set(data.currHint,1);
      await saveStudy(study=>stamp(study,'hint_requested',data.currHint,{hint:1},'hint:'+data.currHint));
      if(!view.querySelector('.curr-hint')) button.closest('form').insertAdjacentHTML('afterend','<p class="curr-hint">'+esc(registry.get(fromHash()[1]).hints[0])+'</p>');
    });
    if(data.currReview) return run(async()=>{
      await saveStudy(study=>{
        const card=study.curriculumCards?.[data.family];
        if(card?.seed!==Number(data.seed)||!dueCard(card,Date.now())) return study;
        const next={...reviewCard(card,data.currReview,Date.now(),study.retention),seed:nextSeed(data.family,study.events,idSeed())};
        return stamp({...study,curriculumCards:{...study.curriculumCards,[data.family]:next}},'review_completed','curr:review:'+data.family,{grade:data.currReview});
      });
      notify('Próxima revisão agendada.');show();
    });
  });

  view.addEventListener('submit',e=>{
    if(state.area!=='curriculo'||!['curr-answer','curr-roadmap'].includes(e.target.id)) return;
    e.preventDefault();
    const inputs=new FormData(e.target);
    if(e.target.id==='curr-roadmap') return run(async()=>{
      const parameters={target:String(inputs.get('target')),budget:Number(inputs.get('budget')),deadline:String(inputs.get('deadline')),alternative:inputs.has('alternative')};
      const now=Date.now(), groups=state.data.groups, questions=state.questions, index=catalogIndex(groups);
      const {assessment}=createEngine({groups,questions,study:state.study,now,metadataFor:q=>metadata(q,index)});
      roadmap={...parameters,result:learningPath({...parameters,now,profile:evidenceProfile(state.study),mastery:assessment.states,
        availability:state.study.preferences?.minutes,cards:state.study.curriculumCards})};
      show();
    });
    return run(async()=>{
      const item=exercise(e.target.dataset.family,Number(e.target.dataset.seed));
      const outcome=grade(item,String(inputs.get('answer')));
      if(!outcome.valid) throw Error('Digite um número, por exemplo 3/2 ou 1,5. Use a unidade indicada no campo.');
      const at=Date.now();
      await saveStudy(study=>{
        if(resultOf(study,'question_answered',item.id)) return study;
        const correct=outcome.correct;
        const assisted=Boolean(active.get(item.id)||resultOf(study,'hint_requested',item.id));
        const {id,skill,level}=item.definition;
        const newStudy=stamp(study,'question_answered',item.id,{correct,assisted,skill,family:id,level},'answer:'+item.id);
        if(study.curriculumCards?.[id]) return newStudy;
        const interval=correct&&!assisted?3:1;
        const card={kind:'problem',due:addDays(today(new Date(at)),interval),interval,repetitions:0,lapses:0,ease:2.5,seed:nextSeed(id,newStudy.events,idSeed())};
        return {...newStudy,curriculumCards:{...study.curriculumCards,[id]:card}};
      });
      show();
    });
  });
  return {show};
}

function descendants(id) {
  return curriculum.micro.filter(node=>node.subject===id.split('.')[0]&&node.area===id.split('.')[1]&&node.topic===id.split('.')[2]);
}
