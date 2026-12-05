import { attachCurriculum } from './intelligence/curriculum/view.mjs';
import { attachGuided } from './intelligence/guided/view.mjs';
import { studyTime } from './planner.mjs';
import { schedule } from './planner-view.mjs';
import { attachPlanner } from './planner-controller.mjs';
import { byTime, checkPlacement, clock, fromClock, isStudy } from './calendar.mjs';
import { discipline, disciplineLabel } from './design.mjs';
import { checkedQuestions, normalize } from './model.mjs';
import { addDays, emptyStudy, monday, reviewsFor, today, validateTask } from './study.mjs';
import { dashboard, performance as performanceView, revisions, taskDialog } from './desk.mjs';
import { esc as mark, empty, icon, pageHeading } from './ui.mjs';
import { loadPublished, mergedCatalog, mergedQuestions } from './acervo.mjs';
import { expandedOrigin } from './treino-ampliado.mjs';
import { catalogIndex, examQuestions, levels, metadata, registerAttempt } from './learning.mjs';
import { choices, examsView, formatSeconds } from './extras.mjs';
import { mergeStudyExport, readStudyExport } from './portable.mjs';
import { mathText } from './math.mjs';
import { attachIntelligence } from './intelligence/view.mjs';
import { appendEvent, event as learningEvent } from './intelligence/persistence/events.mjs';
import { dueCard, isFsrsCard, reviewCard } from './intelligence/memory/fsrs.mjs';

let published={source:null,data:{groups:[],documents:[]},questions:[]};
let privateLibrary={groups:[],documents:[]};
let onlineImport=false;
function withPrivate(data) {
  return {groups:[...privateLibrary.groups,...data.groups],documents:[...privateLibrary.documents,...data.documents]};
}

const sections = {
  curriculo:['Currículo','book'], guiado:['Estudo guiado','play'], estudo:['Sessão de estudo','play'], inicio:['Visão geral','home'], cronograma:['Cronograma','calendar'], revisoes:['Revisões','review'],
  inteligencia:['Inteligência','bulb'], aulas:['Aulas','play'], questoes:['Questões','questions'], apostilas:['Apostilas','book'],
  desempenho:['Desempenho','chart'], simulados:['Simulados','clock'], importar:['Meu acervo','upload'],
};
const nav = document.querySelector('#nav');
const dialog = document.querySelector('#task-dialog');
const menu = document.querySelector('#menu');
for (const placeholder of document.querySelectorAll('[data-symbol]')) placeholder.innerHTML = icon(placeholder.dataset.symbol);
nav.innerHTML = [['Estudo','inicio','guiado','curriculo','inteligencia','cronograma','revisoes','simulados','desempenho'],['Biblioteca','aulas','questoes','apostilas','importar']]
  .map(([name,...items])=>`<div class="nav-group"><span>${name}</span>${items.map(route=>`<a href="#${route}">${icon(sections[route][1])}<span>${sections[route][0]}</span></a>`).join('')}</div>`).join('');


const view = document.querySelector('#view');
const status = document.querySelector('#status');
const activeQuestions=new WeakMap();
let examQuestionAt=0;
let examTimer=0;
const themeButton=document.querySelector('#theme');
function applyTheme(theme) {
  document.documentElement.dataset.theme=theme;
  const label = {system:'Sistema',light:'Claro',dark:'Escuro'}[theme];
  themeButton.textContent=label;
  themeButton.title='Tema atual: '+label;
  themeButton.setAttribute('aria-label','Alternar tema. Atual: '+label);
}
let theme='system';
try { theme=localStorage.getItem('bbf.theme') || 'system'; } catch {}
applyTheme(['light','dark'].includes(theme)?theme:'system');
themeButton.addEventListener('click',()=>{
  const modes=['system','light','dark'];
  const next=modes[(modes.indexOf(document.documentElement.dataset.theme)+1)%modes.length];
  applyTheme(next);
  try { localStorage.setItem('bbf.theme',next); } catch {}
});
const allowVideo = file => /\.(mp4|webm)$/i.test(file.name) && ['', 'video/mp4', 'video/webm'].includes(file.type);
const state = { area:'inicio', query:'', module:null, lesson:null, mediaUrl:null, data:{ groups:[], documents:[] }, questions:[], progress:{}, study:emptyStudy(), selected:null, reviewFilter:'pendentes', questionGroup:'', questionSubject:'', questionStatus:'', questionOrigin:'', questionLevel:'', questionSubtopic:'', questionReference:'', questionQuery:'', questionPage:0, examPosition:0, examResult:null, calendarMode:'semana' };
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
const documentLink = item => item.hosted
  ? '<button class="ghost" data-open-material="'+mark(item.hosted)+'" data-material-title="'+mark(item.title)+'">'+mark(item.title)+'</button>'
  : '<a href="'+mark(item.href)+'" target="_blank" rel="noopener noreferrer">'+mark(item.title)+icon('external')+'</a>';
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
  const data = withPrivate(mergedCatalog(published.data, localSource));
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
  if (location.hash==='#aulas') await render();
  else location.hash='aulas';
  notify(data.groups.length + ' módulos, ' + allLessons(data).length + ' aulas e ' + state.questions.length + ' questões vinculadas.');
}

function showImports() {
  view.replaceChildren(document.querySelector('#imports').content.cloneNode(true));
  view.querySelector('#online-import').hidden=!onlineImport;
  view.querySelector('#import-files').addEventListener('change',safe(async event => {
    await importFiles(event.target.files);
  }));
  view.querySelector('#export-study').addEventListener('click',safe(async()=>{
    const study={...(await entry('data','study') ?? state.study),activeExam:null,focus:null,agendaHistory:null};
    const progress=await entry('data','progress') ?? state.progress;
    exportJson('progresso-bbf.json',{format:'bbf.study',version:1,study,progress});
  }));
  view.querySelector('#import-study').addEventListener('change',safe(async event=>{
    const file=event.target.files[0];
    if (!file) return;
    if (file.size>10_000_000) throw Error('O arquivo de progresso excede 10 MB.');
    const incoming=readStudyExport(JSON.parse(await file.text()));
    const merged=mergeStudyExport(state.study,state.progress,incoming);
    await saveLessonProgress(merged.progress,merged.study);
    event.target.value='';
    notify('Progresso importado e mesclado.');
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
    results.innerHTML = docs.length ? docs.map(group=>'<section class="panel padded"><h2>'+mark(group.area)+'</h2><ul class="document-list">'+group.items.map(item=>'<li>'+documentLink(item)+'</li>').join('')+'</ul></section>').join('') : '<p>Nenhuma apostila neste recorte.</p>';
    return;
  }
  const groups = state.data.groups.filter(group => normalize(group.title+' '+group.section).includes(query) ||
    group.items.some(item=>normalize([item.title,item.course,item.teacher,item.exam,item.libraryTopic].filter(Boolean).join(' ')).includes(query)));
  results.innerHTML = groups.length ? [...new Set(groups.map(group=>group.section))].map(section=>'<section class="category library-section" data-subject="'+discipline(section)[0]+'"><h2>'+disciplineLabel(section)+'</h2><div class="grid">'+
    groups.filter(group=>group.section===section).map(group=>'<button class="module-card" data-module="'+mark(group.id)+'"><span class="symbol">'+icon(discipline(section)[1])+'</span><strong>'+mark(group.title)+'</strong><small>'+group.items.filter(item=>state.progress[item.key]).length+' / '+group.items.length+' aulas concluídas'+
    (group.private?' · '+studyTime(Math.ceil(group.items.reduce((sum,item)=>sum+item.durationSeconds,0)/60))+' · Biblioteca privada':'')+'</small></button>').join('')+'</div></section>').join('')
    : '<p>Nenhum módulo neste recorte.</p>';
}

const currentGroup = () => state.data.groups.find(item=>item.id===state.module);
const currentLesson = () => currentGroup()?.items.find(item=>item.key===state.lesson);

async function attachPlayback(lesson,video) {
  if (!video) return;
  let checkpoint=0;
  let saved=state.study.playback[lesson.key]?.seconds ?? 0;
  video.addEventListener('loadedmetadata',()=>{
    if (saved>0 && Number.isFinite(video.duration) && saved<video.duration-2) video.currentTime=saved;
  });
  video.addEventListener('error',()=>notify('O navegador não conseguiu reproduzir o arquivo vinculado.'));
  const update = safe(async (event)=>{
    const seconds=Math.floor(video.currentTime);
    if (seconds===saved || event.type==='timeupdate' && Date.now()-checkpoint<5000) return;
    checkpoint=Date.now();
    saved=seconds;
    await saveStudy(study=>({...study,playback:{...study.playback,[lesson.key]:{updated:checkpoint,seconds}}}));
  });
  for (const type of ['timeupdate','pause','seeked','ended']) video.addEventListener(type,update);
}

function trackLessonStart(study,lesson,at=Date.now()) {
  return appendEvent({...study,playback:{...study.playback,[lesson.key]:{updated:at,seconds:study.playback[lesson.key]?.seconds??0}}},
    learningEvent('lesson:'+today()+':'+lesson.key,'lesson_started',lesson.key,at));
}

function lessonVideo(lesson,local) {
  if(local||lesson.hosted) return '<video class="video" id="local-video" controls preload="metadata"></video>';
  return lesson.video?'<iframe class="video" title="Vídeo da aula no Drive" loading="lazy" referrerpolicy="no-referrer" src="'+mark(lesson.video)+'" allowfullscreen></iframe>':
    empty('play','Vídeo não vinculado','Abra a aula na biblioteca para vincular um arquivo autorizado.');
}

async function loadGuidedVideo(lesson,player,isCurrent) {
  const local=await entry('videos',lesson.key);
  if(!isCurrent()) return;
  player.innerHTML=lessonVideo(lesson,local)+(lesson.video?'<p class="muted video-note">O vídeo exige acesso no Google Drive. '+link(lesson.video.replace(/\/preview$/,'/view'),'Abrir no Drive')+'</p>':'')+
    '<a href="#aulas/'+encodeURIComponent(lesson.key)+'">Abrir aula na biblioteca</a>';
  const video=player.querySelector('video');
  if(video) {
    if(local) state.mediaUrl=URL.createObjectURL(local);
    attachPlayback(lesson,video);
    video.src=state.mediaUrl||lesson.hosted;
  }
  await saveStudy(study=>trackLessonStart(study,lesson));
}

async function finishGuidedLesson(lesson,update) {
  await saveLessonProgress(progress=>({...progress,[lesson.key]:true}),study=>{
    const next=update(study);
    if(next===study||next.completed[lesson.key]) return next;
    const at=Date.now();
    return appendEvent({...next,completed:{...next.completed,[lesson.key]:{date:today(new Date(at)),title:lesson.title}}},
      learningEvent(crypto.randomUUID(),'lesson_completed',lesson.key,at));
  });
}

function privatePlayer(lesson) {
  const saved=state.study.lessonNotes?.[lesson.key];
  return '<div class="actions" aria-label="Controles de reprodução"><button data-video-jump="-10">Voltar 10 s</button><button data-video-jump="10">Avançar 10 s</button>'+
    '<label>Velocidade <select id="private-speed" aria-label="Velocidade de reprodução">'+[.75,1,1.25,1.5,1.75,2].map(rate=>'<option '+(rate===1?'selected':'')+'>'+rate+'</option>').join('')+
    '</select></label><button data-private-marker>Marcar este instante</button></div>'+
    '<details class="result-details"><summary>Anotações e marcadores</summary><label class="file-label">Anotações da aula<textarea rows="4" maxlength="3000" data-private-note>'+mark(saved?.text)+'</textarea></label>'+
    '<div class="actions" id="private-markers">'+privateMarkers(saved)+'</div></details>';
}

function privateMarkers(saved) {
  return (saved?.markers??[]).map(second=>'<button data-video-marker="'+second+'">Ir a '+formatSeconds(second)+'</button>').join('');
}

async function showLesson() {
  const group = currentGroup();
  const lesson = currentLesson();
  const visit = renderVersion;
  const local = lesson ? await entry('videos',lesson.key) : null;
  if (visit !== renderVersion) return;
  if(lesson) saveStudy(study=>trackLessonStart(study,lesson)).catch(error=>notify(error.message));
  const related=lesson?.materials??state.data.documents.flatMap(row=>row.items).filter(item=>normalize(item.title).includes(normalize(group.title))).slice(0,5);
  const display=lesson?lessonVideo(lesson,local):'';
  if (local) state.mediaUrl = URL.createObjectURL(local);
  const body = lesson ? '<p class="eyebrow">'+disciplineLabel(group.section)+'<span>'+mark(group.title)+'</span></p><h2>'+mark(lesson.title)+'</h2><p class="lesson-meta muted">'+mark(lesson.duration)+'</p>'+display+
    (!local&&!lesson.hosted&&lesson.video?'<p class="muted video-note">A reprodução segue o acesso concedido no Google Drive. Vincule um vídeo local autorizado para retomar pelo tempo salvo.</p>':'')+
    '<div class="actions">'+(lesson.video ? link(lesson.video.replace(/\/preview$/,'/view'),'Abrir no Drive') : '')+(lesson.source ? link(lesson.source,'Abrir no BBF') : '')+
    '<button data-done aria-pressed="'+Boolean(state.progress[lesson.key])+'">'+(state.progress[lesson.key]?'Concluída':'Marcar como concluída')+'</button></div>'+
    (lesson.private?privatePlayer(lesson):'<label class="file-label">Vincular vídeo desta aula <input id="video-file" type="file" accept="video/mp4,video/webm,.mp4,.webm"></label>')+
    (lesson.filename?'<p class="muted">Arquivo original · '+mark(lesson.filename)+'</p>':'')+
    (related.length?'<details class="result-details"><summary>Materiais do assunto</summary><ul class="document-list">'+related.map(item=>'<li>'+documentLink(item)+'</li>').join('')+'</ul></details>':'')+
    '<section id="questions"></section>' : '';
  const index=group.items.findIndex(item=>item.key===lesson?.key);
  const neighbors=[['Anterior',group.items[index-1]],['Próxima',group.items[index+1]]].filter(([,item])=>item);
  view.innerHTML = '<div class="actions"><button data-catalog>Voltar aos módulos</button>'+(group.private?neighbors.map(([label,item])=>
    '<button data-lesson="'+mark(item.key)+'">'+label+'</button>').join('')+
    '<button data-private-priority aria-pressed="'+(state.study.privateCourse===group.id)+'">'+(state.study.privateCourse===group.id?'Curso priorizado':'Priorizar curso no cronograma')+'</button>':link(group.href,'Abrir módulo original'))+'</div>'+
    '<div class="split"><article class="panel padded">'+body+'</article><aside class="panel padded"><h2>Aulas do módulo</h2><ol class="lesson-list">'+
    group.items.map(item=>'<li><button data-lesson="'+mark(item.key)+'" aria-current="'+(item.key===lesson?.key?'page':'false')+'">'+(item.position===9999?'':mark(item.position)+' · ')+mark(item.title)+'</button></li>').join('')+'</ol></aside></div>';
  if (state.mediaUrl || lesson?.hosted) {
    const video=view.querySelector('#local-video');
    attachPlayback(lesson,video);
    video.src=state.mediaUrl || lesson.hosted;
  }
  if (lesson) showQuestions(lesson);
}

function questionCards(questions, offset=0, session=null) {
  const index=catalogIndex(state.data.groups);
  return questions.map((question,i)=>{
    const answer=Object.hasOwn(state.study.answers,question.id)?state.study.answers[question.id]:null;
    const info=metadata(question,index);
    const favorite=state.study.favorites[question.id]===true;
    return '<form class="question" data-question="'+mark(question.id)+'"'+(session?' data-session="'+mark(session)+'"':'')+'><fieldset><legend>Questão '+(i+offset+1)+'</legend>'+
      '<div class="question-meta">'+disciplineLabel(info.subject)+'<span>'+mark(info.topic)+' · '+mark(levels[info.level])+'</span>'+
      '<button type="button" class="ghost compact" data-favorite="'+mark(question.id)+'" aria-pressed="'+favorite+'">'+(favorite?'Favoritada':'Favoritar')+'</button>'+
      '<button type="button" class="ghost compact" data-queue-card="'+mark(question.id)+'">Revisar depois</button></div>'+
      (question.origem?'<p class="muted question-origin">'+mark(question.origem)+'</p>':'')+'<p>'+mathText(question.enunciado)+'</p>'+choices(question,answer?.choice)+
      '<div class="actions"><button type="submit" class="primary">Corrigir</button><button type="button" class="ghost" data-doubt="'+mark(question.id)+'" aria-pressed="'+Boolean(state.study.doubts?.[question.id])+'">'+(state.study.doubts?.[question.id]?'Dúvida marcada':'Marcar dúvida')+'</button></div>'+
      '<details class="question-draft"><summary>Rascunho</summary><label class="file-label">Sua resolução<textarea data-draft="'+mark(question.id)+'" maxlength="3000" rows="3">'+mark(state.study.drafts?.[question.id])+'</textarea></label></details><div class="answer" role="status">'+(answer?feedback(question,answer.choice):'')+'</div></fieldset></form>';
  }).join('');
}

function feedback(question, chosen) {
  const letter=String.fromCharCode(65+question.gabarito);
  const result=chosen===question.gabarito?'Correta':'Incorreta';
  return '<strong>'+result+' · Gabarito '+letter+'</strong><p>'+mathText(question.alternativas[question.gabarito])+
    '</p>'+(question.explicacao?'<p>'+mathText(question.explicacao)+'</p>':'');
}

function showQuestions(lesson) {
  const questions=state.questions.filter(item=>item.aula===lesson.key||lesson.lessonRefs?.includes(item.aula));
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
  const route=location.hash.slice(1).split('/')[0];
  return Object.hasOwn(sections,route)?route:'inicio';
};
function selectScheduleDay(date) {
  state.selected=date;
  if (state.area==='cronograma') history.replaceState(null,'','#cronograma/'+date);
}
function applyRouteSelection() {
  if (activeRoute()==='cronograma' && location.hash.startsWith('#cronograma/')) {
    const date=location.hash.slice('#cronograma/'.length);
    if (/^\d{4}-\d{2}-\d{2}$/.test(date) && Number.isFinite(Date.parse(date)) && addDays(date,0)===date) state.selected=date;
  }
  if (activeRoute()!=='aulas') return;
  const raw=location.hash.slice('#aulas/'.length);
  let key=null;
  try { if (location.hash.startsWith('#aulas/')) key=decodeURIComponent(raw); } catch {}
  const group=state.data.groups.find(item=>item.items.some(lesson=>lesson.key===key));
  state.module=group?.id ?? null;
  state.lesson=group?key:null;
}
function navigate(route) {
  if (location.hash==='#'+route) { state.area=route; render().catch(error=>notify(error.message)); }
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
  if(state.area==='cronograma') { const timeline=view.querySelector('.timeline-scroll'); state.timelineLeft=timeline?.scrollLeft; state.timelineTop=timeline?.scrollTop; state.plannerPageY=window.scrollY; }
  state.area=activeRoute();
  applyRouteSelection();
  state.query='';
  state.questionPage=0;
  closeMenu();
  if(document.startViewTransition&&!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const transition=document.startViewTransition(render);
    transition.ready.catch(()=>{});
    transition.finished.catch(()=>{});
    await transition.updateCallbackDone;
  } else await render();
  document.querySelector('#main').focus({preventScroll:true});
  window.scrollTo(0,state.area==='cronograma'?state.plannerPageY??0:0);
}));
async function saveStudy(update) {
  const database=await db;
  const before=state.study;
  const delta=typeof update==='function'?null:Object.fromEntries(Object.entries(update).filter(([key,value])=>before[key]!==value));
  return new Promise((resolve,reject)=>{
    const tx=database.transaction('data','readwrite');
    const store=tx.objectStore('data');
    const request=store.get('study');
    let next;
    let failure;
    request.onsuccess=()=>{
      const latest={...emptyStudy(),...request.result};
      try {
        next=delta?{...latest,...delta}:update(latest);
        store.put(next,'study');
      } catch (error) { failure=error; tx.abort(); }
    };
    tx.oncomplete=()=>{ state.study=next; resolve(next); };
    tx.onabort=tx.onerror=()=>reject(failure??tx.error??request.error);
  });
}

async function saveLessonProgress(progress, study) {
  const database=await db;
  await new Promise((resolve,reject)=>{
    const tx=database.transaction('data','readwrite');
    const store=tx.objectStore('data');
    const read=store.get('study');
    const readProgress=store.get('progress');
    let failure;
    readProgress.onsuccess=()=>{
      try {
        const latest={...emptyStudy(),...read.result};
        const next=typeof study==='function'?study(latest):study;
        if(next!==latest) {
          progress=typeof progress==='function'?progress(readProgress.result??{}):progress;
          store.put(progress,'progress');
          store.put(next,'study');
        } else progress=readProgress.result??{};
        study=next;
      } catch(error) {failure=error;tx.abort();}
    };
    tx.oncomplete=resolve;
    tx.onabort=tx.onerror=()=>reject(failure??tx.error);
  });
  state.progress=progress;
  state.study=study;
}
const bankPageSize=12;
const identifiedInBbf=question=>/Identificada no BBF/i.test(question.origem||'');
const questionFilters={
  'question-subject':'questionSubject', 'question-module':'questionGroup',
  'question-status':'questionStatus', 'question-origin':'questionOrigin', 'question-level':'questionLevel', 'question-subtopic':'questionSubtopic', 'question-reference':'questionReference',
};
const fieldOptions=(values,selected)=>values.map(([value,label])=>'<option value="'+mark(value)+'" '+(value===selected?'selected':'')+'>'+mark(label)+'</option>').join('');
const field=(id,label,values,selected)=>'<label class="file-label" for="'+id+'">'+label+'<select id="'+id+'">'+fieldOptions(values,selected)+'</select></label>';

function renderQuestionBank() {
  const {questionSubject,questionGroup,questionStatus,questionOrigin,questionLevel,questionSubtopic,questionReference,questionQuery}=state;
  const index=catalogIndex(state.data.groups);
  const query=normalize(questionQuery.trim());
  const references=[...new Set(state.questions.map(row=>metadata(row,index).reference).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'pt-BR'));
  const lessonIds=new Set(state.questions.map(question=>question.aula));
  const groups=state.data.groups.filter(group=>group.items.some(lesson=>lessonIds.has(lesson.key)));
  const subjects=[...new Set(groups.map(group=>group.section))];
  const selectable=groups.filter(group=>!questionSubject||group.section===questionSubject);
  const visible=questionGroup?selectable.filter(group=>group.id===questionGroup):selectable;
  const keys=new Set(visible.flatMap(group=>group.items.map(item=>item.key)));
  const questions=state.questions.filter(question=>{
    if ((questionSubject||questionGroup)&&!keys.has(question.aula)) return false;
    const answer=Object.hasOwn(state.study.answers,question.id)?state.study.answers[question.id]:null;
    const answered=Boolean(answer);
    const info=metadata(question,index);
    if (questionLevel && Number(questionLevel)!==info.level) return false;
    if (questionSubtopic && question.aula!==questionSubtopic) return false;
    if (questionReference && questionReference!==info.reference) return false;
    if (questionStatus==='errors' && (!answer || answer.correct)) return false;
    if (questionStatus==='doubts'&&!state.study.doubts?.[question.id]) return false;
    if (questionStatus==='favorites' && !state.study.favorites[question.id]) return false;
    if (query && !normalize(info.topic+' '+info.subtopic+' '+question.enunciado).includes(query)) return false;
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
    field('question-status','Andamento',[['','Todas'],['pending','Para responder'],['done','Respondidas'],['errors','Caderno de erros'],['favorites','Favoritas'],['doubts','Com dúvida']],questionStatus)+
    field('question-origin','Origem',[['','Todas'],['bbf','Identificadas no BBF'],['ita','Adaptações do ITA'],['author','Autorais'],['expanded','Treino ampliado']],questionOrigin)+
    field('question-reference','Referência',[['','Todas'],...references.map(value=>[value,value])],questionReference)+
    field('question-level','Dificuldade',[['','Todas'],...levels.slice(1).map((level,i)=>[String(i+1),level])],questionLevel)+
    (questionGroup?field('question-subtopic','Subassunto',[['','Todos'],...visible.flatMap(group=>group.items.filter(item=>lessonIds.has(item.key)).map(item=>[item.key,item.title]))],questionSubtopic):'')+
    '<form id="question-search" class="file-label"><label for="question-query">Buscar enunciados</label><div class="actions"><input id="question-query" name="query" type="search" maxlength="120" value="'+mark(questionQuery)+'"><button>Buscar</button></div></form>'+
    '</div><p class="question-count" tabindex="-1">'+(questions.length?(offset+1)+'–'+Math.min(offset+bankPageSize,questions.length)+' de ':'')+questions.length+' questões</p></section>'+result;
}

function planTask() {
  const prefix='#questoes/plano/';
  if (!location.hash.startsWith(prefix)) return null;
  return state.study.tasks.find(task=>encodeURIComponent(task.id)===location.hash.slice(prefix.length) && task.questionIds?.length);
}

function planAnswered(task) {
  const attempts=new Set(state.study.attempts.filter(row=>row.session===task.id).map(row=>row.question));
  return task.questionIds.filter(id=>attempts.has(id)).length;
}

function renderPlannedPractice() {
  const task=planTask();
  const back='<a class="button" href="#cronograma'+(task?'/'+encodeURIComponent(task.date):'')+'">Voltar ao cronograma</a>';
  if (!task) {
    view.innerHTML=pageHeading('Lista de estudo','Esta atividade não está disponível neste navegador.',back);
    return;
  }
  const bank=new Map(state.questions.map(question=>[question.id,question]));
  const questions=task.questionIds.map(id=>bank.get(id)).filter(Boolean);
  const complete='<button class="primary" data-task-done="'+mark(task.id)+'" data-plan-complete'+(task.doneDate||planAnswered(task)<task.questionIds.length?' hidden':'')+'>Concluir bloco</button>';
  view.innerHTML=pageHeading(task.title,studyTime(task.minutes)+' · '+questions.length+' '+(questions.length===1?'questão':'questões'),'<div class="actions">'+back+complete+'</div>')+
    '<section class="panel padded" aria-label="Lista de questões do cronograma"><p id="practice-progress" role="status">'+planAnswered(task)+' de '+questions.length+' respondidas nesta lista</p>'+
    (questions.length?questionCards(questions,0,task.id):'<p>As questões vinculadas não estão no acervo deste navegador.</p>')+'</section>';
}

try {
  const preferences=JSON.parse(localStorage.getItem('bbf.plannerUi')??'{}');
  if(['dia','semana','mes','agenda','roadmap'].includes(preferences.mode)) state.calendarMode=preferences.mode;
  if(typeof preferences.subject==='string') state.calendarSubject=preferences.subject;
  if(typeof preferences.kind==='string') state.calendarKind=preferences.kind;
} catch {}
const curricula=attachCurriculum({state,view,saveStudy,notify});
const guided=attachGuided({state,view,render,notify,saveStudy,completeLesson:finishGuidedLesson,loadVideo:loadGuidedVideo});
const intelligence=attachIntelligence({state,view,notify,saveStudy});
const planner=attachPlanner({state,view,dialog,render,notify,saveStudy,selectScheduleDay});
const focusSet=focusDate=>state.study.tasks.filter(row=>row.date===focusDate&&row.kind!=='Compromisso').sort(byTime);
const activeFocusTask=()=>focusSet(state.study.focus?.date).find(row=>row.id===state.study.focus?.task);
const focusElapsed=(focus,task)=>Math.min(task.minutes,Math.round(((focus.elapsed??0)+(focus.started?Date.now()-focus.started:0))/60000));

function focusToolbar() {
  const focus=state.study.focus;
  const task=activeFocusTask();
  if(!task) return '';
  const rows=focusSet(focus.date).filter(isStudy);
  const done=rows.filter(row=>row.doneDate).length;
  const timer=focus.started?'Sessão em andamento':'Sessão pausada';
  return '<div class="focus-toolbar"><div><strong>'+timer+'</strong><span>'+done+' / '+rows.length+' blocos de estudo</span></div>'+
    '<progress aria-label="Progresso da sessão" value="'+done+'" max="'+Math.max(1,rows.length)+'"></progress><div class="actions">'+
    (focus.started?'<button data-focus-pause>'+icon('pause')+' Pausar</button>':'<button data-focus-resume>Retomar</button>')+
    '<button data-focus-done class="primary">Concluir e avançar</button><a class="button" href="#estudo">Ver sessão</a></div></div>';
}

function insertFocusToolbar() {
  const task=activeFocusTask();
  if(task && (state.area==='questoes'&&planTask()?.id===task.id || state.area==='aulas'&&currentLesson()?.key===task.lesson))
    view.insertAdjacentHTML('afterbegin',focusToolbar());
}

function renderFocus() {
  const date=state.study.focus?.date||today();
  const rows=focusSet(date);
  const task=activeFocusTask();
  const next=task&&!task.doneDate?task:rows.find(row=>!row.doneDate);
  const back='<a class="button" href="#cronograma/'+date+'">Voltar ao cronograma</a>';
  if(!next) {
    view.innerHTML=pageHeading('Sessão de estudo',rows.length?'Você encerrou os blocos deste dia.':'Escolha um dia com atividades no cronograma.',back);
    return;
  }
  view.innerHTML=pageHeading('Sessão de estudo',date,back)+
    (task?focusToolbar():'')+'<section class="focus-main"><p>'+mark(next.kind)+' · '+studyTime(next.minutes)+'</p><h2>'+mark(next.title)+'</h2>'+
    (next.kind==='Intervalo'?'<p>Quando terminar a pausa, conclua o intervalo para avançar.</p>':(next.lesson||next.questionIds?.length)?'<button class="primary" data-focus-open>Abrir conteúdo</button>':'<p>Conclua o bloco depois de terminar a atividade.</p>')+
    '</section><label class="file-label focus-note">Dificuldade encontrada<textarea data-focus-note maxlength="2000" rows="2" placeholder="O que você quer retomar depois?">'+mark(next.note)+'</textarea></label>';
}

async function advanceFocus() {
  const focus=state.study.focus;
  const task=activeFocusTask();
  if(!task) return;
  await saveStudy(study=>{
    const tasks=study.tasks.map(row=>row.id===task.id?{...row,doneDate:today(),actualMinutes:isStudy(row)?focusElapsed(focus,row):undefined}:row);
    const next=tasks.filter(row=>row.date===focus.date&&row.kind!=='Compromisso'&&!row.doneDate).sort(byTime)[0];
    const updated={...study,tasks,focus:next?{date:focus.date,task:next.id,elapsed:0,started:Date.now()}:{date:focus.date}};
    return next?updated:appendEvent(updated,learningEvent(crypto.randomUUID(),'study_session_completed',focus.date,Date.now()));
  });
  navigate('estudo');
}

function openFocusContent() {
  const task=activeFocusTask();
  if(task?.lesson) openLesson(task.lesson);
  else if(task?.questionIds?.length) navigate('questoes/plano/'+encodeURIComponent(task.id));
}

const palette=document.querySelector('#palette');
const paletteQuery=palette.querySelector('input');
let paletteIndex=0;
function paintPalette() {
  const query=normalize(paletteQuery.value.trim());
  const pages=Object.entries(sections).filter(([route,[title]])=>route!=='estudo'&&(!query||normalize(title).includes(query)))
    .map(([id,[title,symbol]])=>({path:id,title,detail:'Página',symbol}));
  const lessons=state.data.groups.flatMap(group=>group.items.map(item=>({...item,section:group.section,topic:group.title})));
  const recent=[...lessons].filter(item=>state.study.playback[item.key]).sort((a,b)=>state.study.playback[b.key].updated-state.study.playback[a.key].updated);
  const results=query?lessons.filter(item=>normalize(item.title+' '+item.topic+' '+item.section).includes(query)).slice(0,7):recent.slice(0,3);
  const content=results.map(item=>({path:'aulas/'+encodeURIComponent(item.key),title:item.title,detail:item.section,symbol:'play'}));
  const questions=query.length>=3?state.questions.filter(item=>normalize(item.enunciado).includes(query)).slice(0,4).map(item=>({path:'questoes/item/'+encodeURIComponent(item.id),title:item.enunciado,detail:'Questão',symbol:'questions'})):[];
  const rows=query?[...pages,...content,...questions]:[...content,...pages];
  paletteIndex=Math.min(paletteIndex,Math.max(rows.length-1,0));
  palette.querySelector('.palette-results').innerHTML=rows.length?rows.map((entry,i)=>'<a href="#'+mark(entry.path)+'" '+(i===paletteIndex?'data-highlight':'')+'>'+icon(entry.symbol)+'<span>'+mark(entry.title.slice(0,104))+'</span><small>'+mark(entry.detail)+'</small></a>').join(''):'<p>Nenhum resultado.</p>';
}
function openPalette() { paletteIndex=0; paletteQuery.value=''; paintPalette(); palette.showModal(); paletteQuery.focus(); }
document.querySelector('#search-global').addEventListener('click',openPalette);
paletteQuery.addEventListener('input',()=>{paletteIndex=0;paintPalette();});
palette.addEventListener('click',event=>{if(event.target.closest('a,[data-close-palette]'))palette.close();});
palette.addEventListener('keydown',event=>{if(event.key==='Escape'){event.preventDefault();palette.close();}});
paletteQuery.addEventListener('keydown',event=>{
  const links=[...palette.querySelectorAll('.palette-results a')];
  if(!links.length) return;
  if(event.key==='Enter') {event.preventDefault();links[paletteIndex]?.click();}
  if(event.key==='ArrowDown'||event.key==='ArrowUp') {
    event.preventDefault();
    paletteIndex=(paletteIndex+(event.key==='ArrowDown'?1:-1)+links.length)%links.length;
    paintPalette(); palette.querySelector('[data-highlight]')?.scrollIntoView({block:'nearest'});
  }
});
document.addEventListener('keydown',event=>{
  if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='k') {
    event.preventDefault(); if(palette.open) palette.close(); else if(!dialog.open) openPalette();
  }
  if(event.target.closest('input,textarea,select,[contenteditable]')||dialog.open||palette.open) return;
  if(state.area==='cronograma'&&(event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='z') {
    event.preventDefault(); view.querySelector('[data-history="'+(event.shiftKey?'redo':'undo')+'"]:not(:disabled)')?.click();
  }
});
const compact=document.querySelector('#collapse-rail');
const applyRail=collapsed=>{document.body.classList.toggle('rail-collapsed',collapsed);compact.setAttribute('aria-expanded',String(!collapsed));};
try { applyRail(localStorage.getItem('bbf.rail')==='compact'); } catch {}
compact.addEventListener('click',()=>{
  const collapsed=!document.body.classList.contains('rail-collapsed'); applyRail(collapsed);
  try { localStorage.setItem('bbf.rail',collapsed?'compact':'full'); } catch {}
});

function singleQuestion() {
  const code=location.hash.slice('#questoes/item/'.length);
  const question=state.questions.find(row=>encodeURIComponent(row.id)===code);
  view.innerHTML=pageHeading('Questão','Prática individual','<a class="button" href="#questoes">Banco de questões</a>')+
    (question?'<section class="panel padded question-results">'+questionCards([question])+'</section>':'<p>Questão indisponível neste dispositivo.</p>');
}

async function render() {
  renderVersion++;
  const oldVideo=view.querySelector('#local-video');
  if (oldVideo) {
    oldVideo.pause();
  }
  if (state.mediaUrl) { URL.revokeObjectURL(state.mediaUrl); state.mediaUrl=null; }
  clearInterval(examTimer);
  for (const anchor of document.querySelectorAll('#nav a,.mobile-tabs a')) {
    if (anchor.hash==='#'+state.area) anchor.setAttribute('aria-current','page');
    else anchor.removeAttribute('aria-current');
  }
  document.querySelector('#breadcrumb').textContent=sections[state.area][0];
  view.setAttribute('aria-busy','false');
  if (state.area==='curriculo') return curricula.show();
  if (state.area==='guiado') return guided.show();
  if (state.area==='inteligencia') return intelligence.show();
  if (state.area==='importar') return showImports();
  if (state.area==='inicio') { view.innerHTML=dashboard(state); return; }
  if (state.area==='cronograma') {
    try { localStorage.setItem('bbf.plannerUi',JSON.stringify({mode:state.calendarMode,subject:state.calendarSubject,kind:state.calendarKind})); } catch {}
    const scroll=view.querySelector('.timeline-scroll');
    const left=scroll?.scrollLeft??state.timelineLeft??0;
    const top=scroll?.scrollTop??state.timelineTop??0;
    view.innerHTML=schedule(state);
    planner.layout();
    const next=view.querySelector('.timeline-scroll');
    if(next) { next.scrollLeft=left; next.scrollTop=top; }
    return;
  }
  if (state.area==='estudo') return renderFocus();
  if (state.area==='revisoes') { view.innerHTML=revisions(state); return; }
  if (state.area==='desempenho') { view.innerHTML=performanceView(state); return; }
  if (state.area==='questoes') {
    if(location.hash.startsWith('#questoes/item/')) return singleQuestion();
    if(location.hash.startsWith('#questoes/plano/')) { renderPlannedPractice(); insertFocusToolbar(); return; }
    return renderQuestionBank();
  }
  if (state.area==='simulados') {
    view.innerHTML=examsView(state);
    examQuestionAt=performance.now();
    if (state.study.activeExam) examTimer=setInterval(safe(tickExam),500);
    return;
  }
  if (state.area==='aulas' && currentGroup()) { await showLesson(); insertFocusToolbar(); return; }
  const heading=state.area==='aulas'?pageHeading('Aulas','Encontre as aulas recuperadas por matéria e módulo.'):pageHeading('Apostilas','Consulte os materiais por área ou busque por assunto.');
  if (!state.data.groups.length && !state.data.documents.length) {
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
  const target='aulas/'+encodeURIComponent(key);
  if (location.hash==='#'+target) return;
  location.hash=target;
}

document.addEventListener('click',safe(async event=>{
  const button=event.target.closest('button');
  if (!button) {
    if (event.target.closest('#nav a')) closeMenu();
    return;
  }
  if (button.dataset.openMaterial) {
    const file=button.dataset.openMaterial;
    if (!/^\/materials\/[a-z0-9_-]+\.pdf$/i.test(file)) return;
    dialog.innerHTML='<header><h2 id="task-title">'+mark(button.dataset.materialTitle)+'</h2><button class="icon-button ghost" data-close-dialog aria-label="Fechar">×</button></header><iframe class="document-frame" title="'+mark(button.dataset.materialTitle)+'" src="'+mark(file)+'"></iframe>';
    dialog.showModal();
  } else if (button.dataset.examResult) {
    state.examResult=button.dataset.examResult;
    await render();
  } else if (button.dataset.favorite) {
    const id=button.dataset.favorite;
    const next=await saveStudy(study=>{
      const favorites={...study.favorites};
      if (favorites[id]) delete favorites[id];
      else favorites[id]=true;
      return {...study,favorites};
    });
    button.setAttribute('aria-pressed',String(Boolean(next.favorites[id])));
    button.textContent=next.favorites[id]?'Favoritada':'Favoritar';
  } else if (button.dataset.queueCard) {
    const id=button.dataset.queueCard;
    await saveStudy(study=>{
      const card=study.cards[id];
      return {...study,cards:{...study.cards,[id]:{...(card??{ease:2.5,interval:1,repetitions:0,lapses:0}),due:today(),dueAt:isFsrsCard(card)?Date.now():undefined}}};
    });
    notify('Questão adicionada à fila de revisão.');
  } else if (button.dataset.card) {
    button.disabled=true;
    const id=button.dataset.card;
    const at=Date.now();
    await saveStudy(study=>{
      if(!study.cards[id]||!dueCard(study.cards[id],at)) return study;
      const next=reviewCard(study.cards[id],button.dataset.grade,at,study.retention);
      return appendEvent({...study,cards:{...study.cards,[id]:next}},learningEvent(crypto.randomUUID(),'review_completed',id,at,{grade:button.dataset.grade}));
    });
    await render();
    notify('Revisão registrada.');
  } else if (button.dataset.practiceGroup) {
    const group=state.data.groups.find(row=>row.id===button.dataset.practiceGroup);
    if (!group) return;
    Object.assign(state,{questionSubject:group.section,questionGroup:group.id,questionStatus:'',questionOrigin:'',questionLevel:'',questionSubtopic:'',questionReference:'',questionQuery:'',questionPage:0});
    navigate('questoes');
  } else if (button.dataset.examStep) {
    state.examPosition+=Number(button.dataset.examStep);
    await render();
  } else if (button.hasAttribute('data-finish-exam')) {
    if (button.dataset.confirm!=='true') {
      button.dataset.confirm='true';
      button.textContent='Confirmar entrega';
      notify('As questões sem resposta ficarão em branco.');
      return;
    }
    await finishExam(state.study.activeExam?.id);
  } else if (button.hasAttribute('data-generate-plan')) {
    planner.open();
  } else if (button.dataset.focusStart) {
    const date=button.dataset.focusStart;
    const next=focusSet(date).find(row=>!row.doneDate);
    if(!next) return;
    await saveStudy(study=>({...study,focus:study.focus?.date===date&&study.focus?.task===next.id?study.focus:{date,task:next.id,started:Date.now(),elapsed:0}}));
    navigate('estudo');
  } else if (button.hasAttribute('data-focus-open')) {
    openFocusContent();
  } else if (button.hasAttribute('data-focus-done')) {
    await advanceFocus();
  } else if (button.hasAttribute('data-focus-pause')||button.hasAttribute('data-focus-resume')) {
    const resume=button.hasAttribute('data-focus-resume');
    await saveStudy(study=>{
      const focus=study.focus;
      if(!focus?.task) return study;
      return {...study,focus:{...focus,elapsed:(focus.elapsed??0)+(focus.started?Date.now()-focus.started:0),started:resume?Date.now():null}};
    });
    await render();
  } else if (button.dataset.doubt) {
    const id=button.dataset.doubt;
    await saveStudy(study=>({...study,doubts:{...study.doubts,[id]:!study.doubts?.[id]}}));
    button.setAttribute('aria-pressed',String(Boolean(state.study.doubts[id])));
    button.textContent=state.study.doubts[id]?'Dúvida marcada':'Marcar dúvida';
  } else if (button.dataset.calendarMode) {
    state.calendarMode=button.dataset.calendarMode;
    if(state.calendarMode==='dia') selectScheduleDay(today());
    await render();
    view.querySelector('[data-calendar-mode][aria-pressed="true"]')?.focus();
  } else if (button.dataset.questionStep) {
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
    await planner.save(tasks=>tasks.filter(task=>task.id!==id));
    dialog.close();
    await render();
    notify('Atividade removida.');
  } else if (button.hasAttribute('data-close-dialog')) {
    dialog.close();
  } else if (button.dataset.day) {
    selectScheduleDay(button.dataset.day);
    await render();
    view.querySelector('[data-day][aria-pressed="true"]')?.focus();
  } else if (button.dataset.week) {
    const delta=Number(button.dataset.week);
    const selected=state.selected||today();
    if (!delta) selectScheduleDay(today());
    else if (state.calendarMode==='mes') {
      const month=new Date(selected.slice(0,7)+'-01T12:00:00Z');
      month.setUTCMonth(month.getUTCMonth()+Math.sign(delta));
      selectScheduleDay(month.toISOString().slice(0,10));
    } else selectScheduleDay(addDays(selected,delta));
    await render();
    view.querySelector('[data-week="'+delta+'"]')?.focus();
  } else if (button.dataset.reviewFilter) {
    state.reviewFilter=button.dataset.reviewFilter; await render();
    view.querySelector('[data-review-filter][aria-pressed="true"]')?.focus();
  } else if (button.dataset.taskDone) {
    const task=state.study.tasks.find(row=>row.id===button.dataset.taskDone);
    if (!task) return;
    button.disabled=true;
    await planner.save(tasks=>tasks.map(row=>row.id===task.id?{...row,doneDate:row.doneDate?null:today()}:row));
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
  } else if (button.hasAttribute('data-private-priority')) {
    const group=currentGroup();
    if(!group?.private) return;
    const next=await saveStudy(study=>({...study,privateCourse:study.privateCourse===group.id?null:group.id}));
    button.setAttribute('aria-pressed',String(next.privateCourse===group.id));
    button.textContent=next.privateCourse===group.id?'Curso priorizado':'Priorizar curso no cronograma';
  } else if (button.dataset.videoJump||button.dataset.videoMarker) {
    const video=view.querySelector('#local-video');
    if(video&&Number.isFinite(video.duration)) video.currentTime=Math.max(0,Math.min(video.duration,button.dataset.videoMarker?
      Number(button.dataset.videoMarker):video.currentTime+Number(button.dataset.videoJump)));
  } else if (button.hasAttribute('data-private-marker')) {
    const lesson=currentLesson();
    const video=view.querySelector('#local-video');
    if(!lesson?.private||!video||video.readyState<1) return;
    const second=Math.floor(video.currentTime);
    const result=await saveStudy(study=>{
      const prior=study.lessonNotes?.[lesson.key];
      const markers=[...new Set([...(prior?.markers??[]),second])].sort((a,b)=>a-b);
      if(markers.length>100) throw Error('Limite de 100 marcadores por aula.');
      return {...study,lessonNotes:{...study.lessonNotes,[lesson.key]:{text:prior?.text??'',markers}}};
    });
    const markers=view.querySelector('#private-markers');
    if(markers) markers.innerHTML=privateMarkers(result.lessonNotes[lesson.key]);
    notify('Marcador salvo neste dispositivo.');
  } else if (button.dataset.openLesson) {
    openLesson(button.dataset.openLesson);
  } else if (button.dataset.module) {
    const group=state.data.groups.find(item=>item.id===button.dataset.module);
    if (group?.items[0]) openLesson(group.items[0].key);
  } else if (button.dataset.lesson) {
    openLesson(button.dataset.lesson);
  } else if (button.hasAttribute('data-catalog')) {
    location.hash='aulas';
  } else if (button.hasAttribute('data-done')) {
    const lesson=currentLesson();
    if (!lesson) return;
    const next={...state.progress,[lesson.key]:!state.progress[lesson.key]};
    await saveLessonProgress(next,study=>{
      const completed={...study.completed};
      if (next[lesson.key]) completed[lesson.key]={date:today(),title:lesson.title};
      else delete completed[lesson.key];
      const updated={...study,completed};
      return next[lesson.key]?appendEvent(updated,learningEvent(crypto.randomUUID(),'lesson_completed',lesson.key,Date.now())):updated;
    });
    button.setAttribute('aria-pressed',String(next[lesson.key]));
    button.textContent=next[lesson.key]?'Concluída':'Marcar como concluída';
  }
}));

dialog.addEventListener('submit',safe(async event=>{
  event.preventDefault();
  const form=event.target;
  if(form.id==='plan-form') return;
  const button=event.submitter;
  if (button) button.disabled=true;
  try {
    const values=Object.fromEntries(new FormData(form));
    if (form.id==='plan-form') return;
    const task=validateTask(values);
    await planner.save((tasks,preferences)=>{
      const edited=form.dataset.edit;
      const old=tasks.find(row=>row.id===edited);
      const fixed=values.fixed==='on'||task.kind==='Compromisso';
      const minute=fromClock(values.start);
      const row={...old,...task,id:old?.id??crypto.randomUUID(),fixed,generated:false,subject:values.subject||undefined,
        start:minute??(old?undefined:planner.daySlot(task.date,task.minutes,tasks,preferences)),doneDate:old?.doneDate??null,
        ...(old&&old.kind!==task.kind?{questionIds:undefined,lesson:undefined,group:undefined}:{})};
      checkPlacement(row,tasks,preferences);
      return edited?tasks.map(item=>item.id===edited?row:item):[...tasks,row];
    });
    if (state.area==='cronograma') selectScheduleDay(task.date);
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
    if (target==='question-subject'||target==='question-module') state.questionSubtopic='';
    state.questionPage=0;
    renderQuestionBank();
    view.querySelector('#'+target)?.focus();
    return;
  }
  if (event.target.hasAttribute('data-focus-note')) {
    const task=activeFocusTask();
    if(task) await saveStudy(study=>({...study,tasks:study.tasks.map(row=>row.id===task.id?{...row,note:event.target.value.slice(0,2000)}:row)}));
    return;
  }
  if(event.target.hasAttribute('data-draft')) {
    const id=event.target.dataset.draft;
    await saveStudy(study=>({...study,drafts:{...study.drafts,[id]:event.target.value.slice(0,3000)}}));
    return;
  }
  if(event.target.id==='private-speed') {
    const video=view.querySelector('#local-video');
    if(video) video.playbackRate=Number(event.target.value);
    return;
  }
  if(event.target.hasAttribute('data-private-note')) {
    const lesson=currentLesson();
    const text=event.target.value.slice(0,3000);
    if(lesson?.private) await saveStudy(study=>({...study,lessonNotes:{...study.lessonNotes,[lesson.key]:{
      markers:study.lessonNotes?.[lesson.key]?.markers??[],text}}}));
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

view.addEventListener('focusin',event=>{
  const form=event.target.closest('form[data-question]');
  if (form && !activeQuestions.has(form)) activeQuestions.set(form,performance.now());
});

async function tickExam() {
  const exam=state.study.activeExam;
  const label=view.querySelector('#exam-timer');
  if (!exam || !label) return;
  const seconds=Math.max(0,Math.ceil((exam.ends-Date.now())/1000));
  label.textContent=formatSeconds(seconds);
  if (!seconds) {
    clearInterval(examTimer);
    await finishExam(exam.id);
  }
}

async function finishExam(id) {
  if (!id) return;
  const byId=new Map(state.questions.map(question=>[question.id,question]));
  await saveStudy(study=>{
    const exam=study.activeExam;
    if (exam?.id!==id) return study;
    let next=study;
    const date=today();
    for (const questionId of exam.ids) {
      const question=byId.get(questionId);
      const choice=exam.picks[questionId];
      if (!question || !Number.isInteger(choice)) continue;
      next=registerAttempt(next,question,choice,date,id+':'+questionId,exam.timings[questionId],id,{at:Date.now()});
    }
    return {...next,activeExam:null,exams:[...next.exams,{...exam,date,seconds:Math.min(exam.duration,Math.max(0,Math.round((Date.now()-exam.started)/1000)))}]};
  });
  state.examResult=id;
  await render();
  notify('Simulado corrigido. Veja os resultados por disciplina.');
}

view.addEventListener('submit',safe(async event=>{
  event.preventDefault();
  const form=event.target;
  const values=new FormData(form);
  if (form.id==='question-search') {
    state.questionQuery=String(values.get('query') ?? '');
    state.questionPage=0;
    renderQuestionBank();
    view.querySelector('.question-count')?.focus();
    return;
  }
  if (form.id==='exam-config') {
    const count=Number(values.get('count'));
    const minutes=Number(values.get('minutes'));
    if (!Number.isInteger(count) || count<1 || count>50 || !Number.isInteger(minutes) || minutes<1 || minutes>180) throw Error('Informe de 1 a 50 questões e de 1 a 180 minutos.');
    const ids=examQuestions(state.questions,catalogIndex(state.data.groups),{...Object.fromEntries(values),count},pool=>{
      for (let i=pool.length-1;i>0;i--) {
        const j=Math.floor(Math.random()*(i+1));
        [pool[i],pool[j]]=[pool[j],pool[i]];
      }
      return pool;
    });
    if (ids.length<count) throw Error('Há '+ids.length+' questões neste recorte. Reduza a quantidade ou altere os filtros.');
    const started=Date.now();
    await saveStudy(study=>study.activeExam?study:{...study,activeExam:{id:crypto.randomUUID(),ids,picks:{},timings:{},started,duration:minutes*60,ends:started+minutes*60000}});
    state.examPosition=0;
    await render();
    return;
  }
  if (form.id==='exam-answer') {
    const id=form.dataset.id;
    const question=state.questions.find(row=>row.id===id);
    const exam=state.study.activeExam;
    if (!question || !exam || !values.has('choice')) return;
    if (Date.now()>=exam.ends) { await finishExam(exam.id); return; }
    const choice=Number(values.get('choice'));
    if (!Number.isInteger(choice) || choice<0 || choice>=question.alternativas.length) throw Error('Escolha uma alternativa.');
    const seconds=Math.round((performance.now()-examQuestionAt)/1000);
    const updated=await saveStudy(study=>{
      if (study.activeExam?.id!==exam.id) return study;
      const active=study.activeExam;
      return {...study,activeExam:{...active,picks:{...active.picks,[id]:choice},timings:{...active.timings,[id]:(active.timings[id]??0)+seconds}}};
    });
    if (updated.activeExam?.id!==exam.id) { await render(); return; }
    state.examPosition=Math.min(state.examPosition+1,exam.ids.length-1);
    await render();
    notify('Resposta salva.');
    return;
  }
  if (form.dataset.question) {
    const question=state.questions.find(row=>row.id===form.dataset.question);
    if (!question || !values.has('choice')) return;
    const start=activeQuestions.get(form);
    const chosen=Number(values.get('choice'));
    if (event.submitter) event.submitter.disabled=true;
    try {
      const revealed=Boolean(form.querySelector('.answer details[open]'));
      await saveStudy(study=>registerAttempt(study,question,chosen,today(),crypto.randomUUID(),start==null?null:(performance.now()-start)/1000,form.dataset.session??null,{at:Date.now(),revealed}));
      activeQuestions.delete(form);
      form.querySelector('.answer').innerHTML=feedback(question,chosen);
      const task=planTask();
      const caption=view.querySelector('#practice-progress');
      if (task && caption) {
        const answered=planAnswered(task);
        const total=view.querySelectorAll('form[data-session]').length;
        caption.textContent=answered+' de '+total+' respondidas nesta lista';
        const complete=view.querySelector('[data-plan-complete]');
        if (complete) complete.hidden=Boolean(task.doneDate)||answered<task.questionIds.length;
      }
    } finally { if (event.submitter) event.submitter.disabled=false; }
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
  {
    const local=location.hostname==='127.0.0.1'||location.hostname==='localhost';
    try {
      const read=path=>fetch(path,{cache:'no-store',signal:AbortSignal.timeout(3500)});
      let response=await read('/api/content?action=catalog');
      onlineImport=[200,401,503].includes(response.status)&&Boolean(response.headers.get('Content-Type')?.includes('application/json'));
      if(local&&!onlineImport) response=await read('/__bbf/catalog');
      const json=response.headers.get('Content-Type')?.includes('application/json');
      if(response.ok&&json) {
        const library=await response.json();
        if(library.version===1&&Array.isArray(library.groups)&&Array.isArray(library.documents)) privateLibrary=library;
      }
    } catch { /* Use the original catalog when the private server is absent. */ }
  }
  state.data=withPrivate(mergedCatalog(published.data,workspace?.source));
  state.questions=mergedQuestions(published.questions,workspace?.questions||[]);
  state.progress=(await entry('data','progress'))||{};
  state.study={...emptyStudy(),...await entry('data','study')};
  state.area=activeRoute();
  applyRouteSelection();
  if (state.study.activeExam?.ends<=Date.now()) await finishExam(state.study.activeExam.id);
  else await render();
}
start().catch(error=>{ notify('Falha ao abrir o armazenamento local. '+error.message); showImports(); });

if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(()=>{});
