import { checkedQuestions, normalize } from './model.mjs';
import { addDays, emptyStudy, monday, reviewsFor, today, validateTask } from './study.mjs';
import { dashboard, performance, revisions, schedule, taskDialog } from './desk.mjs';
import { esc as mark, empty, icon, pageHeading } from './ui.mjs';
import { loadPublished, mergedCatalog, mergedQuestions } from './acervo.mjs';
import { expandedOrigin } from './treino-ampliado.mjs';

let published={source:null,data:{groups:[],documents:[]},questions:[]};

const sections = {
  inicio:['Visão geral','home'], cronograma:['Cronograma','calendar'], revisoes:['Revisões','review'],
  aulas:['Aulas','play'], questoes:['Questões','questions'], apostilas:['Apostilas','book'],
  desempenho:['Desempenho','chart'], importar:['Meu acervo','upload'],
};
const nav = document.querySelector('#nav');
const dialog = document.querySelector('#task-dialog');
const menu = document.querySelector('#menu');
for (const placeholder of document.querySelectorAll('[data-symbol]')) placeholder.innerHTML = icon(placeholder.dataset.symbol);
nav.innerHTML = [['Estudo','inicio','cronograma','revisoes','desempenho'],['Biblioteca','aulas','questoes','apostilas','importar']]
  .map(([name,...items])=>`<div class="nav-group"><span>${name}</span>${items.map(route=>`<a href="#${route}">${icon(sections[route][1])}<span>${sections[route][0]}</span></a>`).join('')}</div>`).join('');


const view = document.querySelector('#view');
const status = document.querySelector('#status');
const allowVideo = file => /\.(mp4|webm)$/i.test(file.name) && ['', 'video/mp4', 'video/webm'].includes(file.type);
const state = { area:'inicio', query:'', module:null, lesson:null, mediaUrl:null, data:{ groups:[], documents:[] }, questions:[], progress:{}, study:emptyStudy(), week:null, selected:null, reviewFilter:'pendentes', questionGroup:'', questionSubject:'', questionStatus:'', questionOrigin:'', questionPage:0 };
const db = new Promise((resolve, reject) => {
  const open = indexedDB.open('bbf-recuperacao', 1);
  open.onupgradeneeded = () => { open.result.createObjectStore('data'); open.result.createObjectStore('videos'); };
  open.onsuccess = () => resolve(open.result);
  open.onerror = () => reject(open.error);
});
async function entry(store, key, value) {
  const database = await db;
  const writing = value !== undefined;
  return new Promise((resolve, reject) => {
    const tx = database.transaction(store, writing ? 'readwrite' : 'readonly');
    const box = tx.objectStore(store);
    const request = writing ? box.put(value,key) : box.get(key);
    tx.oncomplete = () => resolve(writing ? undefined : request.result);
    tx.onabort = tx.onerror = () => reject(tx.error ?? request.error);
  });
}
const notify = message => { status.textContent = message; };
const safe = handler => async event => {
  try { await handler(event); }
  catch (error) { notify(error.message || 'Não foi possível completar a ação.'); }
};
const allLessons = data => data.groups.flatMap(group => group.items);
const link = (href,label) => '<a class="button" href="'+mark(href)+'" target="_blank" rel="noopener noreferrer">'+mark(label)+'</a>';

function exportJson(name, value) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(value,null,2)], {type:'application/json'}));
  const anchor = document.createElement('a');
  anchor.href = url; anchor.download = name; anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function importFiles(files) {
  const items = new Map();
  for (const file of files) {
    if (file.size > 20_000_000) throw Error(file.name + ' excede 20 MB.');
    let json;
    try { json = JSON.parse(await file.text()); }
    catch { throw Error('JSON inválido em ' + file.name); }
    items.set(file.name, json);
  }
  const workspace = await entry('data','workspace');
  const source = items.get('acervo-bbf.json') || workspace?.source || published.source || {};
  const next = { modules:items.get('modulos.json') ?? source.modules,
    lists:items.get('aulas-por-modulo.json') ?? source.lists,
    summaries:items.get('apostilas.json') ?? source.summaries,
    media:items.get('referencias-media.json') ?? source.media };
  const hasCatalog = items.has('acervo-bbf.json') || ['modulos.json','aulas-por-modulo.json','apostilas.json','referencias-media.json'].some(name=>items.has(name));
  const localSource=hasCatalog?next:workspace?.source;
  const data = mergedCatalog(published.data, localSource);
  let questions = workspace?.questions || [];
  const inputs = [...items.values()].filter(value => Array.isArray(value?.questoes));
  if (inputs.length) {
    const index = new Map(questions.map(q=>[q.id,q]));
    const keys = new Set(allLessons(data).map(row => row.key));
    for (const input of inputs) for (const item of checkedQuestions(input,keys)) index.set(item.id,item);
    questions = [...index.values()];
  }
  await entry('data','workspace',{ source:localSource, questions });
  state.questions = mergedQuestions(published.questions,questions);
  state.data = data;
  state.module = null;
  state.lesson = null;
  navigate('aulas');
  notify(data.groups.length + ' módulos, ' + allLessons(data).length + ' aulas e ' + state.questions.length + ' questões vinculadas.');
}

function showImports() {
  view.replaceChildren(document.querySelector('#imports').content.cloneNode(true));
  view.querySelector('#import-files').addEventListener('change',safe(async event => {
    await importFiles(event.target.files);
  }));
  view.querySelector('#export-questions').addEventListener('click', () => {
    exportJson('questoes-bbf.json',{versao:1,questoes:state.questions});
  });
  view.querySelector('#bulk-video').addEventListener('change',safe(async event => {
    const index = new Map();
    for (const lesson of allLessons(state.data)) {
      if (!lesson.filename) continue;
      const name = normalize(lesson.filename);
      index.set(name, index.has(name) ? null : lesson.key);
    }
    let count=0;
    let skipped=0;
    for (const file of event.target.files) {
      const key=index.get(normalize(file.name));
      if (!key || !allowVideo(file)) { skipped++; continue; }
      await entry('videos',key,file);
      count++;
    }
    notify(count+' vídeo(s) vinculado(s). '+skipped+' sem correspondência. É possível vincular esses arquivos na aula.');
  }));
  view.querySelector('#export-index').addEventListener('click',safe(() => {
    const index = state.data.groups.flatMap(group=>group.items.map(lesson=>({aula:lesson.key,modulo:group.title,titulo:lesson.title})));
    if (!index.length) throw Error('Importe o catálogo antes de exportar os IDs.');
    exportJson('ids-aulas.json', index);
  }));
}

function searchBox(label) {
  return '<label class="search-box">'+icon('search')+'<span class="sr-only">'+label+'</span><input type="search" id="search" placeholder="'+label+'" value="'+mark(state.query)+'"></label><div id="results"></div>';
}

function filterCatalog() {
  const results = view.querySelector('#results');
  const query = normalize(state.query.trim());
  if (state.area === 'apostilas') {
    const docs = state.data.documents.map(group=>({ ...group, items:group.items.filter(item=>normalize(group.area+' '+item.title).includes(query))})).filter(group=>group.items.length);
    results.innerHTML = docs.length ? docs.map(group=>'<section class="panel padded"><h2>'+mark(group.area)+'</h2><ul class="document-list">'+group.items.map(item=>'<li><a href="'+mark(item.href)+'" target="_blank" rel="noopener noreferrer">'+mark(item.title)+icon('external')+'</a></li>').join('')+'</ul></section>').join('') : '<p>Nenhuma apostila neste recorte.</p>';
    return;
  }
  const groups = state.data.groups.filter(group => normalize(group.title+' '+group.section).includes(query) ||
    group.items.some(item=>normalize(item.title).includes(query)));
  results.innerHTML = groups.length ? [...new Set(groups.map(group=>group.section))].map(section=>'<section class="category"><h2>'+mark(section)+'</h2><div class="grid">'+
    groups.filter(group=>group.section===section).map(group=>'<button class="module-card" data-module="'+mark(group.id)+'"><span class="symbol">'+icon('play')+'</span><strong>'+mark(group.title)+'</strong><small>'+group.items.filter(item=>state.progress[item.key]).length+' / '+group.items.length+' aulas concluídas</small></button>').join('')+'</div></section>').join('')
    : '<p>Nenhum módulo neste recorte.</p>';
}

const currentGroup = () => state.data.groups.find(item=>item.id===state.module);
const currentLesson = () => currentGroup()?.items.find(item=>item.key===state.lesson);

async function showLesson() {
  const group = currentGroup();
  const lesson = currentLesson();
  const visit = renderVersion;
  const local = lesson ? await entry('videos',lesson.key) : null;
  if (visit !== renderVersion) return;
  const display = !lesson ? '' : local
    ? '<video class="video" id="local-video" controls preload="metadata"></video>'
    : lesson.video ? '<iframe class="video" title="Vídeo da aula no Drive" loading="lazy" referrerpolicy="no-referrer" src="'+mark(lesson.video)+'" allowfullscreen></iframe>'
      : empty('play','Vídeo não vinculado','Selecione o MP4 ou WebM desta aula.');
  if (local) state.mediaUrl = URL.createObjectURL(local);
  const body = lesson ? '<p class="eyebrow">'+mark(group.section)+' / '+mark(group.title)+'</p><h2>'+mark(lesson.title)+'</h2>'+display+
    '<div class="actions">'+(lesson.video ? link(lesson.video.replace(/\/preview$/,'/view'),'Abrir no Drive') : '')+(lesson.source ? link(lesson.source,'Abrir no BBF') : '')+
    '<button data-done aria-pressed="'+Boolean(state.progress[lesson.key])+'">'+(state.progress[lesson.key]?'Concluída':'Marcar como concluída')+'</button></div>'+
    '<label class="file-label">Vincular vídeo desta aula <input id="video-file" type="file" accept="video/mp4,video/webm,.mp4,.webm"></label>'+
    (lesson.filename?'<p class="muted">Arquivo original · '+mark(lesson.filename)+'</p>':'')+
    '<section id="questions"></section>' : '';
  view.innerHTML = '<div class="actions"><button data-catalog>Voltar aos módulos</button>'+link(group.href,'Abrir módulo original')+'</div>'+
    '<div class="split"><article class="panel padded">'+body+'</article><aside class="panel padded"><h2>Aulas do módulo</h2><ol class="lesson-list">'+
    group.items.map(item=>'<li><button data-lesson="'+mark(item.key)+'" aria-current="'+(item.key===lesson?.key?'page':'false')+'">'+mark(item.position)+' · '+mark(item.title)+'</button></li>').join('')+'</ol></aside></div>';
  if (state.mediaUrl) view.querySelector('#local-video').src = state.mediaUrl;
  if (lesson) showQuestions(lesson);
}

function questionCards(questions, offset=0) {
  return questions.map((question,i)=>{
    const answer=Object.hasOwn(state.study.answers,question.id)?state.study.answers[question.id]:null;
    return '<form class="question" data-question="'+mark(question.id)+'"><fieldset><legend>Questão '+(i+offset+1)+'</legend>'+(question.origem?'<p class="muted">'+mark(question.origem)+'</p>':'')+'<p>'+mark(question.enunciado)+'</p>'+
      question.alternativas.map((option,index)=>'<label class="option"><input name="choice" type="radio" value="'+index+'" '+(answer?.choice===index?'checked ':'')+'required><span class="choice-letter">'+String.fromCharCode(65+index)+'</span><span>'+mark(option)+'</span></label>').join('')+
      '<button type="submit">Corrigir</button><p class="answer" role="status">'+(answer?mark(feedback(question,answer.choice)):'')+'</p></fieldset></form>';
  }).join('');
}

function feedback(question, chosen) {
  const letter=String.fromCharCode(65+question.gabarito);
  const result=chosen===question.gabarito?'Acertou! ':'Resposta incorreta. ';
  return result+'Gabarito: '+letter+' · '+question.alternativas[question.gabarito]+'.'+(question.explicacao?' '+question.explicacao:'');
}

function showQuestions(lesson) {
  const questions=state.questions.filter(item=>item.aula===lesson.key);
  const section=view.querySelector('#questions');
  section.innerHTML = '<h3>Questões desta aula</h3>'+
    (questions.length ? questionCards(questions) : '<p>Importe questões ou adicione uma questão a esta aula.</p>')+
    '<details class="question"><summary>Adicionar questão a esta aula</summary><form id="add-question"><label class="file-label">Enunciado<textarea required maxlength="12000" name="prompt" rows="3"></textarea></label>'+
    '<label class="file-label">Alternativas, uma por linha<textarea required maxlength="15000" name="choices" rows="4"></textarea></label>'+
    '<label class="file-label">Número da alternativa correta <input type="number" min="1" max="6" required name="answer"></label><label class="file-label">Explicação<textarea name="explanation" maxlength="12000" rows="2"></textarea></label>'+
    '<label class="file-label">Origem <input name="source" maxlength="500"></label><button class="primary">Vincular questão</button></form></details>';
}

let renderVersion=0;
const activeRoute = () => {
  const route=location.hash.slice(1);
  return Object.hasOwn(sections,route)?route:'inicio';
};
function navigate(route) {
  if (activeRoute()===route) { state.area=route; render().catch(error=>notify(error.message)); }
  else location.hash=route;
}
function closeMenu() {
  document.body.classList.remove('nav-open');
  menu.setAttribute('aria-expanded','false');
}
document.querySelector('.skip-link').addEventListener('click',event=>{
  event.preventDefault();
  document.querySelector('#main').focus();
});
document.addEventListener('keydown',event=>{
  if (event.key==='Escape' && document.body.classList.contains('nav-open')) {
    closeMenu();
    menu.focus();
  }
});
menu.addEventListener('click',()=>{
  const open=document.body.classList.toggle('nav-open');
  menu.setAttribute('aria-expanded',String(open));
});
window.addEventListener('hashchange',safe(async ()=>{
  state.area=activeRoute();
  state.query='';
  closeMenu();
  await render();
  document.querySelector('#main').focus({preventScroll:true});
  window.scrollTo(0,0);
}));
async function saveStudy(next) {
  await entry('data','study',next);
  state.study=next;
}

async function saveLessonProgress(progress, study) {
  const database=await db;
  await new Promise((resolve,reject)=>{
    const tx=database.transaction('data','readwrite');
    const store=tx.objectStore('data');
    store.put(progress,'progress');
    store.put(study,'study');
    tx.oncomplete=resolve;
    tx.onabort=tx.onerror=()=>reject(tx.error);
  });
  state.progress=progress;
  state.study=study;
}
const bankPageSize=12;
const identifiedInBbf=question=>/Identificada no BBF/i.test(question.origem||'');
const questionFilters={
  'question-subject':'questionSubject', 'question-module':'questionGroup',
  'question-status':'questionStatus', 'question-origin':'questionOrigin',
};
const fieldOptions=(values,selected)=>values.map(([value,label])=>'<option value="'+mark(value)+'" '+(value===selected?'selected':'')+'>'+mark(label)+'</option>').join('');
const field=(id,label,values,selected)=>'<label class="file-label" for="'+id+'">'+label+'<select id="'+id+'">'+fieldOptions(values,selected)+'</select></label>';

function renderQuestionBank() {
  const {questionSubject,questionGroup,questionStatus,questionOrigin}=state;
  const lessonIds=new Set(state.questions.map(question=>question.aula));
  const groups=state.data.groups.filter(group=>group.items.some(lesson=>lessonIds.has(lesson.key)));
  const subjects=[...new Set(groups.map(group=>group.section))];
  const selectable=groups.filter(group=>!questionSubject||group.section===questionSubject);
  const visible=questionGroup?selectable.filter(group=>group.id===questionGroup):selectable;
  const keys=new Set(visible.flatMap(group=>group.items.map(item=>item.key)));
  const questions=state.questions.filter(question=>{
    if ((questionSubject||questionGroup)&&!keys.has(question.aula)) return false;
    const answered=Object.hasOwn(state.study.answers,question.id);
    if (questionStatus==='pending'&&answered||questionStatus==='done'&&!answered) return false;
    if (questionOrigin==='bbf'&&!identifiedInBbf(question)) return false;
    if (questionOrigin==='ita'&&!/Adaptada do ITA/i.test(question.origem||'')) return false;
    if (questionOrigin==='expanded'&&question.origem!==expandedOrigin) return false;
    if (questionOrigin==='author'&&!/Questão autoral/i.test(question.origem||'')) return false;
    return true;
  }).sort((a,b)=>Number(identifiedInBbf(b))-Number(identifiedInBbf(a)));
  const last=Math.max(0,Math.ceil(questions.length/bankPageSize)-1);
  state.questionPage=Math.min(state.questionPage,last);
  const offset=state.questionPage*bankPageSize;
  const result=questions.length?
    '<section class="panel padded question-results" aria-label="Questões do filtro">'+questionCards(questions.slice(offset,offset+bankPageSize),offset)+
    '<div class="question-pagination"><button type="button" data-question-step="-1" '+(state.questionPage===0?'disabled':'')+'>'+icon('left')+' Anterior</button><span>Página '+(state.questionPage+1)+' de '+(last+1)+'</span><button type="button" data-question-step="1" '+(state.questionPage===last?'disabled':'')+'>Próxima '+icon('right')+'</button></div></section>'
    :'<section class="panel">'+empty('questions','Nenhuma questão neste recorte','Ajuste os filtros para continuar.')+'</section>';
  view.innerHTML=pageHeading('Questões','Resolva, confira o gabarito e leia a resolução na mesma tela.')+
    '<section class="panel padded question-filters" aria-label="Filtros do banco"><div class="question-filter-grid">'+
    field('question-subject','Matéria',[['','Todas'],...subjects.map(subject=>[subject,subject])],questionSubject)+
    field('question-module','Módulo',[['','Todos'],...selectable.map(group=>[group.id,group.title])],questionGroup)+
    field('question-status','Andamento',[['','Todas'],['pending','Para responder'],['done','Respondidas']],questionStatus)+
    field('question-origin','Origem',[['','Todas'],['bbf','Identificadas no BBF'],['ita','Adaptações do ITA'],['author','Autorais'],['expanded','Treino ampliado']],questionOrigin)+
    '</div><p class="question-count" tabindex="-1">'+(questions.length?(offset+1)+'–'+Math.min(offset+bankPageSize,questions.length)+' de ':'')+questions.length+' questões</p></section>'+result;
}

async function render() {
  renderVersion++;
  if (state.mediaUrl) { URL.revokeObjectURL(state.mediaUrl); state.mediaUrl=null; }
  for (const anchor of nav.querySelectorAll('a')) {
    if (anchor.hash==='#'+state.area) anchor.setAttribute('aria-current','page');
    else anchor.removeAttribute('aria-current');
  }
  document.querySelector('#breadcrumb').textContent=sections[state.area][0];
  view.setAttribute('aria-busy','false');
  if (state.area==='importar') return showImports();
  if (state.area==='inicio') { view.innerHTML=dashboard(state); return; }
  if (state.area==='cronograma') { view.innerHTML=schedule(state); return; }
  if (state.area==='revisoes') { view.innerHTML=revisions(state); return; }
  if (state.area==='desempenho') { view.innerHTML=performance(state); return; }
  if (state.area==='questoes') return renderQuestionBank();
  if (state.area==='aulas' && currentGroup()) return showLesson();
  const heading=state.area==='aulas'?pageHeading('Aulas','Encontre as aulas recuperadas por matéria e módulo.'):pageHeading('Apostilas','Consulte os materiais por área ou busque por assunto.');
  if (!state.data.groups.length) {
    view.innerHTML=heading+'<section class="panel">'+empty('book','Seu acervo ainda está vazio','Importe o pacote recuperado do BBF para carregar os conteúdos.','<a class="button" href="#importar">Importar acervo</a>')+'</section>';
    return;
  }
  view.innerHTML=heading+searchBox(state.area==='apostilas'?'Buscar apostilas':'Buscar módulos e aulas');
  view.querySelector('#search').addEventListener('input',event=>{state.query=event.target.value;filterCatalog();});
  filterCatalog();
}

function openLesson(key) {
  const group=state.data.groups.find(item=>item.items.some(lesson=>lesson.key===key));
  if (!group) return;
  state.module=group.id;
  state.lesson=key;
  navigate('aulas');
}

document.addEventListener('click',safe(async event=>{
  const button=event.target.closest('button');
  if (!button) {
    if (event.target.closest('#nav a')) closeMenu();
    return;
  }
  if (button.dataset.questionStep) {
    state.questionPage=Math.max(0,state.questionPage+Number(button.dataset.questionStep));
    renderQuestionBank();
    view.querySelector('.question-count')?.focus();
  } else if(button.hasAttribute('data-new-task')||button.dataset.taskEdit) {
    const selected=state.area==='cronograma'?state.selected||view.querySelector('[data-day][aria-pressed="true"]')?.dataset.day:today();
    dialog.innerHTML=taskDialog(state,button.dataset.taskEdit,button.dataset.newTask||selected);
    dialog.showModal();
  } else if (button.dataset.removeTask) {
    const id=button.dataset.removeTask;
    if (!button.dataset.confirm) {
      button.dataset.confirm='true';
      button.textContent='Confirmar remoção';
      dialog.querySelector('#form-error').textContent='A atividade será removida do cronograma.';
      return;
    }
    await saveStudy({...state.study,tasks:state.study.tasks.filter(task=>task.id!==id)});
    dialog.close();
    await render();
    notify('Atividade removida.');
  } else if (button.hasAttribute('data-close-dialog')) {
    dialog.close();
  } else if (button.dataset.day) {
    state.selected=button.dataset.day; await render();
    view.querySelector('[data-day][aria-pressed="true"]')?.focus();
  } else if (button.dataset.week) {
    const delta=Number(button.dataset.week);
    state.week=delta?addDays(state.week||monday(today()),delta):monday(today());
    state.selected=delta?state.week:today();
    await render();
    view.querySelector('[data-week="'+delta+'"]')?.focus();
  } else if (button.dataset.reviewFilter) {
    state.reviewFilter=button.dataset.reviewFilter; await render();
    view.querySelector('[data-review-filter][aria-pressed="true"]')?.focus();
  } else if (button.dataset.taskDone) {
    const task=state.study.tasks.find(row=>row.id===button.dataset.taskDone);
    if (!task) return;
    button.disabled=true;
    await saveStudy({...state.study,tasks:state.study.tasks.map(row=>row.id===task.id?{...row,doneDate:row.doneDate?null:today()}:row)});
    await render();
    view.querySelector('[data-task-done="'+task.id+'"]')?.focus();
    notify(task.doneDate?'Atividade reaberta.':'Atividade concluída. As revisões foram agendadas.');
  } else if (button.dataset.reviewDone) {
    const id=button.dataset.reviewDone;
    const item=reviewsFor(state.study,today(),{}).find(row=>row.id===id);
    if (!item) return;
    button.disabled=true;
    const reviews={...state.study.reviews};
    if (reviews[id]) delete reviews[id];
    else reviews[id]=today();
    await saveStudy({...state.study,reviews});
    await render();
    notify(item.done?'Revisão reaberta.':'Revisão concluída.');
  } else if (button.dataset.openLesson) {
    openLesson(button.dataset.openLesson);
  } else if (button.dataset.module) {
    state.module=button.dataset.module; state.lesson=currentGroup().items[0]?.key; await render();
  } else if (button.dataset.lesson) {
    state.lesson=button.dataset.lesson; await render();
  } else if (button.hasAttribute('data-catalog')) {
    state.module=null; state.lesson=null; await render();
  } else if (button.hasAttribute('data-done')) {
    const lesson=currentLesson();
    if (!lesson) return;
    const next={...state.progress,[lesson.key]:!state.progress[lesson.key]};
    const completed={...state.study.completed};
    if (next[lesson.key]) completed[lesson.key]={date:today(),title:lesson.title};
    else delete completed[lesson.key];
    await saveLessonProgress(next,{...state.study,completed});
    button.setAttribute('aria-pressed',String(next[lesson.key]));
    button.textContent=next[lesson.key]?'Concluída':'Marcar como concluída';
  }
}));

dialog.addEventListener('submit',safe(async event=>{
  event.preventDefault();
  const form=event.target;
  const button=event.submitter;
  if (button) button.disabled=true;
  try {
    const task=validateTask(Object.fromEntries(new FormData(form)));
    const original=state.study.tasks.find(row=>row.id===form.dataset.edit);
    const tasks=original?state.study.tasks.map(row=>row.id===original.id?{...row,...task}:row):
      [...state.study.tasks,{...task,id:crypto.randomUUID(),doneDate:null}];
    await saveStudy({...state.study,tasks});
    if (state.area==='cronograma') { state.week=monday(task.date); state.selected=task.date; }
    dialog.close();
    await render();
    notify('Atividade salva no cronograma.');
  } catch (error) { form.querySelector('#form-error').textContent=error.message; }
  finally { if (button) button.disabled=false; }
}));

view.addEventListener('change',safe(async event=>{
  const target=event.target.id;
  const filter=questionFilters[target];
  if (filter) {
    state[filter]=event.target.value;
    if (target==='question-subject') state.questionGroup='';
    state.questionPage=0;
    renderQuestionBank();
    view.querySelector('#'+target)?.focus();
    return;
  }
  if (event.target.id!=='video-file') return;
  const file=event.target.files[0];
  const lesson=currentLesson();
  if (!file||!lesson) return;
  if (!allowVideo(file)) throw Error('Selecione um arquivo MP4 ou WebM.');
  await entry('videos',lesson.key,file);
  await render();
  notify('Vídeo vinculado à aula ' + lesson.title + '.');
}));

view.addEventListener('submit',safe(async event=>{
  event.preventDefault();
  const form=event.target;
  const values=new FormData(form);
  if(form.dataset.question) {
    const question=state.questions.find(row=>row.id===form.dataset.question);
    const chosen=Number(values.get('choice'));
    const answers={...state.study.answers,[question.id]:{choice:chosen,correct:chosen===question.gabarito,date:today()}};
    await saveStudy({...state.study,answers});
    form.querySelector('.answer').textContent=feedback(question,chosen);
    return;
  }
  if(form.id==='add-question') {
    const lesson=currentLesson();
    const [question]=checkedQuestions({versao:1,questoes:[{id:crypto.randomUUID(),aula:lesson.key,enunciado:values.get('prompt'),
      alternativas:values.get('choices').split(/\r?\n/).map(line=>line.trim()).filter(Boolean),gabarito:Number(values.get('answer'))-1,
      explicacao:values.get('explanation'),origem:values.get('source')}]},new Set([lesson.key]));
    const workspace=await entry('data','workspace');
    const next=[...(workspace?.questions||[]),question];
    await entry('data','workspace',{...workspace,questions:next});
    state.questions=mergedQuestions(published.questions,next);
    showQuestions(lesson);
    notify('Questão vinculada à aula.');
  }
}));

async function start() {
  const workspace=await entry('data','workspace');
  try { published=await loadPublished(); }
  catch (error) { notify(error.message); }
  state.data=mergedCatalog(published.data,workspace?.source);
  state.questions=mergedQuestions(published.questions,workspace?.questions||[]);
  state.progress=(await entry('data','progress'))||{};
  state.study={...emptyStudy(),...await entry('data','study')};
  state.area=activeRoute();
  await render();
}
start().catch(error=>{ notify('Falha ao abrir o armazenamento local. '+error.message); showImports(); });
