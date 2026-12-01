import { buildCatalog, checkedQuestions, normalize } from './model.mjs';

const view = document.querySelector('#view');
const status = document.querySelector('#status');
const mark = value => String(value ?? '').replace(/[&<>"']/g, key => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' })[key]);
const allowVideo = file => /\.(mp4|webm)$/i.test(file.name) && ['', 'video/mp4', 'video/webm'].includes(file.type);
const state = { area:'aulas', query:'', module:null, lesson:null, mediaUrl:null, data:{ groups:[], documents:[] }, questions:[], progress:{} };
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
  const source = items.get('acervo-bbf.json') || (await entry('data','workspace'))?.source || {};
  const next = { modules:items.get('modulos.json') ?? source.modules,
    lists:items.get('aulas-por-modulo.json') ?? source.lists,
    summaries:items.get('apostilas.json') ?? source.summaries,
    media:items.get('referencias-media.json') ?? source.media };
  const data = buildCatalog(next.modules, next.lists, next.summaries, next.media);
  let questions = state.questions;
  const inputs = [...items.values()].filter(value => Array.isArray(value?.questoes));
  if (inputs.length) {
    const index = new Map(questions.map(q=>[q.id,q]));
    const keys = new Set(allLessons(data).map(row => row.key));
    for (const input of inputs) for (const item of checkedQuestions(input,keys)) index.set(item.id,item);
    questions = [...index.values()];
  }
  await entry('data','workspace',{ source:next, questions });
  state.questions = questions;
  state.data = data;
  state.module = null;
  state.lesson = null;
  state.area = 'aulas';
  await render();
  notify(data.groups.length + ' módulos, ' + allLessons(data).length + ' aulas e ' + questions.length + ' questões vinculadas.');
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
  return '<label class="file-label">'+label+'<input type="search" id="search" value="'+mark(state.query)+'"></label><div id="results"></div>';
}

function filterCatalog() {
  const results = view.querySelector('#results');
  const query = normalize(state.query.trim());
  if (state.area === 'apostilas') {
    const docs = state.data.documents.map(group=>({ ...group, items:group.items.filter(item=>normalize(group.area+' '+item.title).includes(query))})).filter(group=>group.items.length);
    results.innerHTML = docs.length ? docs.map(group=>'<section class="panel"><h2>'+mark(group.area)+'</h2><ul>'+group.items.map(item=>'<li><a href="'+mark(item.href)+'" target="_blank" rel="noopener noreferrer">'+mark(item.title)+'</a></li>').join('')+'</ul></section>').join('') : '<p>Nenhuma apostila neste recorte.</p>';
    return;
  }
  const groups = state.data.groups.filter(group => normalize(group.title+' '+group.section).includes(query) ||
    group.items.some(item=>normalize(item.title).includes(query)));
  results.innerHTML = groups.length ? [...new Set(groups.map(group=>group.section))].map(section=>'<section class="category"><h2>'+mark(section)+'</h2><div class="grid">'+
    groups.filter(group=>group.section===section).map(group=>'<button data-module="'+mark(group.id)+'"><strong>'+mark(group.title)+'</strong><small>'+group.items.length+' aulas</small></button>').join('')+'</div></section>').join('')
    : '<p>Nenhum módulo neste recorte.</p>';
}

const currentGroup = () => state.data.groups.find(item=>item.id===state.module);
const currentLesson = () => currentGroup()?.items.find(item=>item.key===state.lesson);

async function showLesson() {
  const group = currentGroup();
  const lesson = currentLesson();
  const local = lesson ? await entry('videos',lesson.key) : null;
  const display = !lesson ? '' : local
    ? '<video class="video" id="local-video" controls preload="metadata"></video>'
    : lesson.video ? '<iframe class="video" title="Vídeo da aula no Drive" loading="lazy" referrerpolicy="no-referrer" src="'+mark(lesson.video)+'" allowfullscreen></iframe>'
      : '<p>Vincule o MP4 ou WebM desta aula para reproduzir aqui.</p>';
  if (local) state.mediaUrl = URL.createObjectURL(local);
  const body = lesson ? '<p class="eyebrow">'+mark(group.section)+' / '+mark(group.title)+'</p><h2>'+mark(lesson.title)+'</h2>'+display+
    '<div class="actions">'+(lesson.video ? link(lesson.video.replace(/\/preview$/,'/view'),'Abrir no Drive') : '')+(lesson.source ? link(lesson.source,'Abrir no BBF') : '')+
    '<button data-done aria-pressed="'+Boolean(state.progress[lesson.key])+'">'+(state.progress[lesson.key]?'Concluída':'Marcar como concluída')+'</button></div>'+
    '<label class="file-label">Vincular vídeo desta aula <input id="video-file" type="file" accept="video/mp4,video/webm,.mp4,.webm"></label>'+
    (lesson.filename?'<p class="muted">Arquivo original · '+mark(lesson.filename)+'</p>':'')+
    '<section id="questions"></section>' : '';
  view.innerHTML = '<div class="actions"><button data-catalog>Voltar aos módulos</button>'+link(group.href,'Abrir módulo original')+'</div>'+
    '<div class="split"><article class="panel">'+body+'</article><aside class="panel"><h2>Aulas do módulo</h2><ol class="lesson-list">'+
    group.items.map(item=>'<li><button data-lesson="'+mark(item.key)+'" aria-current="'+(item.key===lesson?.key?'page':'false')+'">'+mark(item.position)+' · '+mark(item.title)+'</button></li>').join('')+'</ol></aside></div>';
  if (state.mediaUrl) view.querySelector('#local-video').src = state.mediaUrl;
  if (lesson) showQuestions(lesson);
}

function showQuestions(lesson) {
  const questions=state.questions.filter(item=>item.aula===lesson.key);
  const section=view.querySelector('#questions');
  section.innerHTML = '<h3>Questões desta aula</h3>'+
    (questions.length ? questions.map((question,i)=>'<form class="question" data-question="'+mark(question.id)+'"><fieldset><legend>Questão '+(i+1)+'</legend><p>'+mark(question.enunciado)+'</p>'+
      question.alternativas.map((option,index)=>'<label><input name="choice" type="radio" value="'+index+'" required> '+mark(option)+'</label>').join('')+
      '<button type="submit">Corrigir</button><p class="answer" role="status"></p></fieldset></form>').join('') : '<p>Importe questões ou adicione uma questão que você tenha autorização para usar.</p>')+
    '<details class="question"><summary>Adicionar questão a esta aula</summary><form id="add-question"><label class="file-label">Enunciado<textarea required maxlength="12000" name="prompt" rows="3"></textarea></label>'+
    '<label class="file-label">Alternativas, uma por linha<textarea required maxlength="15000" name="choices" rows="4"></textarea></label>'+
    '<label class="file-label">Número da alternativa correta <input type="number" min="1" max="6" required name="answer"></label><label class="file-label">Explicação<textarea name="explanation" maxlength="12000" rows="2"></textarea></label>'+
    '<label class="file-label">Origem <input name="source" maxlength="500"></label><button class="primary">Vincular questão</button></form></details>';
}

async function render() {
  if (state.mediaUrl) { URL.revokeObjectURL(state.mediaUrl); state.mediaUrl=null; }
  for(const button of document.querySelectorAll('#nav button')) button.setAttribute('aria-current',button.dataset.view===state.area?'page':'false');
  if (state.area==='importar') return showImports();
  if (state.area==='aulas'&&currentGroup()) { await showLesson(); return; }
  if (!state.data.groups.length) {
    view.innerHTML='<section class="panel"><h2>Acervo local vazio</h2><p>Importe o pacote recuperado do BBF para carregar os módulos, aulas e apostilas.</p><button class="primary" data-view="importar">Selecionar arquivos</button></section>';
    return;
  }
  view.innerHTML=searchBox(state.area==='apostilas'?'Buscar apostilas':'Buscar módulos e aulas');
  view.querySelector('#search').addEventListener('input',event=>{state.query=event.target.value;filterCatalog();});
  filterCatalog();
}

document.addEventListener('click',safe(async event => {
  const button=event.target.closest('button');
  if (!button) return;
  if (button.dataset.view) {
    state.area=button.dataset.view; state.query=''; await render();
  } else if (button.dataset.module) {
    state.module=button.dataset.module; state.lesson=currentGroup().items[0]?.key; await render();
  } else if (button.dataset.lesson) {
    state.lesson=button.dataset.lesson; await render();
  } else if (button.hasAttribute('data-catalog')) {
    state.module=null; state.lesson=null; await render();
  } else if (button.hasAttribute('data-done')) {
    const lesson=currentLesson();
    const next={...state.progress,[lesson.key]:!state.progress[lesson.key]};
    await entry('data','progress',next); state.progress=next;
    button.setAttribute('aria-pressed',String(next[lesson.key]));
    button.textContent=next[lesson.key]?'Concluída':'Marcar como concluída';
  }
}));

view.addEventListener('change',safe(async event=>{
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
    const text=chosen===question.gabarito?'Acertou.':'Resposta correta: '+question.alternativas[question.gabarito]+'.';
    form.querySelector('.answer').textContent=text+(question.explicacao?' '+question.explicacao:'');
    return;
  }
  if(form.id==='add-question') {
    const lesson=currentLesson();
    const [question]=checkedQuestions({versao:1,questoes:[{id:crypto.randomUUID(),aula:lesson.key,enunciado:values.get('prompt'),
      alternativas:values.get('choices').split(/\r?\n/).map(line=>line.trim()).filter(Boolean),gabarito:Number(values.get('answer'))-1,
      explicacao:values.get('explanation'),origem:values.get('source')}]},new Set([lesson.key]));
    const workspace=await entry('data','workspace');
    const next=[...state.questions,question];
    await entry('data','workspace',{...workspace,questions:next});
    state.questions=next;
    showQuestions(lesson);
    notify('Questão vinculada à aula.');
  }
}));

async function start() {
  const workspace=await entry('data','workspace');
  if(workspace?.source) {
    const { modules, lists, summaries, media }=workspace.source;
    state.data=buildCatalog(modules,lists,summaries,media);
    state.questions=workspace.questions||[];
  }
  state.progress=(await entry('data','progress'))||{};
  await render();
}
start().catch(error=>{ notify('Falha ao abrir o armazenamento local. '+error.message); showImports(); });
