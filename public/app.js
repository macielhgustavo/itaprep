const main = document.querySelector('#main');
const status = document.querySelector('#status');
const url = new URL(location.href);
const path = url.pathname;
let catalog;
let activeAttempt;
let questionNumber = 0;
let statusTimer;
const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, ch => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' })[ch]);
const dayLabel = date => new Intl.DateTimeFormat('pt-BR', { weekday:'long', day:'numeric', month:'short', timeZone:'UTC' }).format(new Date(date));
const isoOffset = (date, delta) => new Date(Date.parse(date) + 86_400_000 * delta).toISOString().slice(0,10);
const percent = value => value === null ? '—' : value + '%';
const distinct = values => [...new Set(values)];
const weekdays = ['Seg','Ter','Qua','Qui','Sex','Sáb','Dom'];

async function api(path, method = 'GET', data) {
  const res = await fetch('/api/v1' + path, { method, ...(data === undefined ? {} :
    { headers: { 'Content-Type':'application/json' }, body:JSON.stringify(data) }) });
  const payload = await res.json();
  if (!res.ok) throw new Error(payload.error || 'Não foi possível completar a ação.');
  return payload;
}
function notice(message) {
  status.textContent = message;
  clearTimeout(statusTimer);
  statusTimer = setTimeout(() => { status.textContent = ''; }, 4600);
}
function intro(title, description) { return `<header class="intro"><h1>${title}</h1>${description ? `<p>${description}</p>` : ''}</header>`; }
function link(href,label,css='action') { return `<a class="${css}" href="${escapeHtml(href)}">${escapeHtml(label)}</a>`; }
function tile(href, title, text) { return `<a class="tile" href="${escapeHtml(href)}"><h3>${escapeHtml(title)}</h3><small>${escapeHtml(text)}</small></a>`; }
function stat(label, value) { return `<div class="tile"><small>${label}</small><strong class="big">${value}</strong></div>`; }
function empty(message) { return `<p>${message}</p>`; }
function select(name, label, options, selected='', placeholder='Todos') {
  return `<label>${label}<select name="${name}"><option value="">${placeholder}</option>${options.map(option => {
    const [value,text] = Array.isArray(option) ? option : [option,option];
    return `<option value="${escapeHtml(value)}" ${String(value)===String(selected)?'selected':''}>${escapeHtml(text)}</option>`;
  }).join('')}</select></label>`;
}
function mount(html) { main.innerHTML = html; main.setAttribute('aria-busy','false'); }
function sevenDays(stats) {
  return `<div class="plot">${Array.from({length:7}, (_, i) => {
    const date=isoOffset(stats.today,i-6);
    return `<div title="${date}"><span>${stats.byDay[date] || 0}</span><small>${date.slice(-2)}</small></div>`;
  }).join('')}</div>`;
}
function numbers(stats) {
  return `<div class="grid stats">${stat('Respondidas',stats.answered)}${stat('Acertos',stats.correct)}
  ${stat('Erros',stats.wrong)}${stat('Precisão',percent(stats.accuracy))}</div>`;
}

async function dashboard() {
  const [stats, plan, settings]=await Promise.all([api('/stats?period=7'),api('/plan'),api('/settings')]);
  const today=plan.slots.filter(slot=>slot.date===plan.today);
  const tab = url.searchParams.get('aba') || 'desempenho';
  const cards = {
    desempenho: `<h2>Questões nos últimos 7 dias</h2>${sevenDays(stats)}${link('/desempenho','Acompanhar desempenho')}`,
    questoes: `${numbers(stats)}${link('/questoes','Resolver questões','action primary')}`,
    relatorio: `<h2>Relatório da semana</h2><p>${stats.week.done} de ${stats.week.planned} atividades concluídas</p>${link('/relatorios','Abrir relatório')}`,
    conquistas: `<h2>Conquistas</h2><p>${stats.achievements.filter(a=>a.unlocked).length} de ${stats.achievements.length} liberadas</p>${link('/conquistas','Ver conquistas')}`,
  };
  mount(intro(`Olá, ${escapeHtml(settings.name || 'estudante')}`,'Acompanhe seu plano e retome os estudos.') + `
    <div class="layout"><section class="panel"><div class="controls">${[['desempenho','Desempenho'],['questoes','Questões'],['relatorio','Relatório'],['conquistas','Conquistas']].map(([key,label])=>link('/?aba='+key,label,'action '+(tab===key?'primary':''))).join('')}</div>${cards[tab] || cards.desempenho}</section>
    <section class="panel"><h2>Plano de hoje</h2>${today.length?`<ul class="list">${today.map(slot=>`<li>${slot.done?'✓ ':''}${escapeHtml(slot.title)} · ${slot.minutes} min</li>`).join('')}</ul>`:empty('Sem atividades programadas para hoje.')}${link('/cronograma','Abrir cronograma')}</section></div>
    <section><div class="grid">${tile('/aulas','Aulas','Estude por matéria e módulo.')}${tile('/resumos','Resumos','Encontre materiais por tema.')}${tile('/treinamento','Simulados','Crie sessões com seu recorte de questões.')}</div></section>`);
}
async function schedule() {
  const days=[7,14,30].includes(Number(url.searchParams.get('dias'))) ? Number(url.searchParams.get('dias')) : 7;
  const { today, slots }=await api('/plan?days='+days);
  mount(intro('Cronograma','A sequência de conteúdos é distribuída em blocos de 30 minutos.')+
  `<div class="controls">${[7,14,30].map(n=>link('/cronograma?dias='+n,n+' dias','action '+(n===days?'primary':''))).join('')}</div>
  <p>${slots.filter(slot=>!slot.done).length} atividades pendentes</p>`+
  distinct(slots.map(slot=>slot.date)).map(date=>{
    const rows=slots.filter(slot=>slot.date===date);
    return `<section class="panel"><div class="row"><h2>${dayLabel(date)}</h2><span class="tag">${date<today?'Pendência':date===today?'Hoje':''} · ${rows.filter(row=>row.done).length}/${rows.length}</span></div>
      <ul class="list">${rows.map(row=>`<li class="row"><div><strong>${escapeHtml(row.title)}</strong><br><small>${escapeHtml(row.subject)} · ${row.minutes} min</small></div>
      <div class="controls"><button type="button" data-action="activity" data-id="${row.id}" aria-pressed="${row.done}">${row.done?'Realizada':'Marcar como realizada'}</button>
      <button type="button" data-action="materials" data-id="${row.lessonId}">Materiais</button></div></li>`).join('')}</ul></section>`;
  }).join('') + `<dialog id="materials" aria-labelledby="materials-title"></dialog>`);
}
function showMaterials(id) {
  const lesson=catalog.lessons.find(item=>item.id===id);
  const dialog=document.querySelector('#materials');
  dialog.innerHTML=`<form method="dialog"><div class="row"><h2 id="materials-title">Como deseja estudar?</h2><button>Fechar</button></div></form>
  <p>${escapeHtml(lesson.title)}</p><div class="controls">${link('/aulas/'+id,'Aula')}
  ${link('/questoes?subject='+encodeURIComponent(lesson.subject)+'&topic='+encodeURIComponent(lesson.topic),'Questões')}
  ${link('/resumos/'+id,'Resumo')}</div>`;
  dialog.showModal();
}
async function lessons() {
  const progress=await api('/progress');
  mount(intro('Aulas','Selecione uma matéria e avance pelos módulos.')+
  catalog.subjects.map(subject=>`<section><h2>${subject}</h2><div class="grid">${catalog.lessons.filter(item=>item.subject===subject).map(item=>
    tile('/aulas/'+item.id,item.title,item.topic+' · '+(progress.lesson.includes(item.id)?'Concluída':item.minutes+' min'))).join('')}</div></section>`).join(''));
}
async function lesson(id) {
  const item=catalog.lessons.find(entry=>entry.id===id);
  if (!item) return mount(intro('Aula não encontrada')+link('/aulas','Voltar às aulas'));
  const [progress, comments, rating]=await Promise.all([api('/progress'),api('/lessons/'+id+'/comments'),api('/lessons/'+id+'/rating')]);
  const done=progress.lesson.includes(id);
  mount(link('/aulas','Voltar às aulas')+intro(escapeHtml(item.title),escapeHtml(item.subject+' · '+item.topic))+
  `<div class="layout"><div><section class="panel"><h2>Sobre esta aula</h2>${item.video?`<video controls preload="metadata" src="/media/${item.video}" aria-label="${escapeHtml(item.title)}"></video>`:''}<p>${escapeHtml(item.explanation)}</p>
    <button data-action="lesson" data-id="${id}" aria-pressed="${done}">${done?'Aula concluída':'Marcar como concluída'}</button></section>
    <section class="panel"><h2>Avalie esta aula</h2><div class="controls">${[1,2,3,4,5].map(n=>`<button data-action="rating" data-id="${id}" data-stars="${n}" aria-pressed="${rating.stars===n}">${n} de 5</button>`).join('')}</div></section>
    <section class="panel"><h2>Comentários</h2><form data-form="comment" data-id="${id}"><label>Comentário<textarea name="text" required maxlength="1000"></textarea></label>
    <button class="primary">Publicar comentário</button></form><ul class="list">${comments.map(row=>`<li>${escapeHtml(row.body)} <small>${row.date}</small></li>`).join('')}</ul></section></div>
    <aside class="panel"><h2>${escapeHtml(item.subject)}</h2><ul class="list">${catalog.lessons.filter(row=>row.subject===item.subject).map(row=>`<li>${link('/aulas/'+row.id,row.title)}</li>`).join('')}</ul>
    ${link('/questoes?subject='+encodeURIComponent(item.subject)+'&topic='+encodeURIComponent(item.topic),'Praticar este assunto')}${link('/resumos/'+id,'Ler resumo')}</aside></div>`);
}
function summaries() {
  const subject=url.searchParams.get('subject')||'';
  const selectedTopic=url.searchParams.get('topic')||'';
  const list=catalog.summaries.filter(item=>!subject||item.subject===subject);
  mount(intro('Resumos','Busque pelo título, assunto ou conteúdo.')+`<form class="fields" data-form="search">
  <label>Buscar conteúdo<input name="q" value="${escapeHtml(url.searchParams.get('q'))}"></label>
  ${select('subject','Matéria',catalog.subjects,subject)}${select('topic','Assunto',distinct(list.map(item=>item.topic)),selectedTopic)}
  <button class="primary">Buscar</button></form><div id="results" class="grid"></div>`);
  filterSummaries(main.querySelector('form'));
}
function normalize(text) { return text.normalize('NFD').replace(/\p{Diacritic}/gu,'').toLocaleLowerCase('pt-BR'); }
function filterSummaries(form) {
  const options=Object.fromEntries(new FormData(form));
  const list=catalog.summaries.filter(item=>(!options.subject||item.subject===options.subject)&&(!options.topic||item.topic===options.topic)&&normalize([item.title,item.topic,item.text].join(' ')).includes(normalize(options.q.trim())));
  document.querySelector('#results').innerHTML=list.length?list.map(item=>tile('/resumos/'+item.slug,item.title,item.subject+' · '+item.minutes+' min')).join(''):empty('Nenhum resumo encontrado.');
}
function summary(slug) {
  const item=catalog.summaries.find(entry=>entry.slug===slug);
  if (!item) return mount(intro('Resumo não encontrado')+link('/resumos','Voltar aos resumos'));
  mount(link('/resumos','Voltar aos resumos')+intro(escapeHtml(item.title),escapeHtml(item.subject+' · '+item.topic))+
  `<article class="panel" id="reader"><h2>Resumo teórico</h2><p>${escapeHtml(item.text)}</p>
  <div class="controls"><button data-action="fullscreen">Tela cheia</button>${item.lessonId?link('/aulas/'+item.lessonId,'Abrir aula'):''}${item.pdf?link('/media/'+item.pdf,'Abrir PDF'):''}</div></article>`);
}

const filterFields=[['subject','Matéria'],['topic','Tópico'],['subtopic','Subtópico'],['exam','Banca'],['year','Ano'],['difficulty','Dificuldade']];
function renderFilters(selected) {
  const form=document.querySelector('#filters');
  form.querySelector('.fields').innerHTML=filterFields.map(([name,label])=>{
    const options=catalog.questionFilters.filter(row=>(name==='subject'||!selected.subject||row.subject===selected.subject) &&
      (!['subtopic'].includes(name)||!selected.topic||row.topic===selected.topic));
    return select(name,label,distinct(options.map(row=>row[name])).sort(),selected[name]);
  }).join('') + select('history','Meu histórico',[['new','Não respondidas'],['right','Acertadas'],['wrong','Erradas']],selected.history) +
    select('count','Questões',[10,20,30,40,60,100],selected.count||20,'Quantidade padrão');
}
function questionsPage() {
  mount(intro('Banco de Questões',catalog.questionCount+(catalog.demo?' questões demonstrativas disponíveis.':' questões disponíveis.'))+
    `<section class="panel"><form id="filters" data-form="attempt"><div class="fields"></div>
    <div class="controls"><button class="primary">Aplicar filtros e iniciar</button><button type="button" data-action="clear">Limpar filtros</button>
    ${link('/treinamento','Personalizar sessão')}</div></form></section><section id="attempt" aria-live="polite"></section>`);
  renderFilters(Object.fromEntries(url.searchParams));
}
async function training() {
  const all=await api('/attempts');
  const filter=url.searchParams.get('modo');
  const attempts=filter?all.filter(row=>row.mode===filter):all;
  mount(intro('Treinamento','Monte um simulado ou retome uma tentativa.')+
    `<div class="controls"><button class="primary" data-action="new-exam">Criar simulado</button>
      ${link('/treinamento','Todos')}${link('/treinamento?modo=custom','Personalizados')}${link('/treinamento?modo=exam','Modo prova')}</div>
    <div class="grid">${attempts.length?attempts.map(row=>tile('/tentativas/'+row.id,row.title,row.finished?'Finalizada':'Em andamento')).join(''):empty('Nenhuma tentativa nesta categoria.')}</div>
    <dialog id="new-exam" aria-labelledby="exam-title"><form data-form="attempt"><h2 id="exam-title">Criar simulado</h2>
    <div class="fields"><label>Título<input name="title" required maxlength="100"></label>
    <label>Quantidade<input name="count" type="number" min="1" max="100" value="10" required></label>
    ${select('subject','Matéria',catalog.subjects)}${select('difficulty','Dificuldade',['Fácil','Média','Difícil'])}</div>
    <label>Modo prova <input type="checkbox" name="examMode"></label>
    <div class="controls"><button class="primary">Criar e iniciar</button><button type="button" data-action="close-dialog">Cancelar</button></div></form></dialog>`);
}
function renderAttempt() {
  const target=document.querySelector('#attempt');
  const attempt=activeAttempt;
  const q=attempt.questions[questionNumber];
  const responded=attempt.questions.filter(row=>row.choice!==null).length;
  const correct=attempt.questions.filter(row=>row.answer===row.choice).length;
  const finished=Boolean(attempt.finished);
  target.innerHTML=`<article class="panel"><div class="row"><span class="tag">${escapeHtml(attempt.title)} · ${responded}/${attempt.questions.length} respondidas</span>
    ${finished?`<strong>${correct} acertos</strong>`:'<button data-action="finish">Finalizar</button>'}</div>
    <h2>Questão ${questionNumber+1}/${attempt.questions.length}</h2><p>${escapeHtml(q.subject+' · '+q.topic+' · '+q.difficulty)}</p>
    <p class="question">${escapeHtml(q.prompt)}</p>${q.options.map((option,i)=>`<button class="option ${q.answer===i?'correct':q.answer!==undefined&&q.choice===i?'wrong':''}" data-action="answer" data-choice="${i}" aria-pressed="${q.choice===i}" ${finished||(q.choice!==null&&attempt.mode!=='exam')?'disabled':''}>${String.fromCharCode(65+i)} · ${escapeHtml(option)}</button>`).join('')}
    ${q.explanation?`<p><strong>Comentário</strong><br>${escapeHtml(q.explanation)}</p>`:''}
    <div class="controls"><button data-action="back" ${questionNumber===0?'disabled':''}>Anterior</button>
    <button data-action="next" ${questionNumber>=attempt.questions.length-1||(q.choice===null&&attempt.mode!=='exam'&&!finished)?'disabled':''}>Próximo</button></div></article>`;
}
async function attemptPage(id) {
  activeAttempt=await api('/attempts/'+id);
  mount(link('/treinamento','Voltar ao treinamento')+`<section id="attempt" aria-live="polite"></section><dialog id="finish" aria-labelledby="finish-title">
  <h2 id="finish-title">Finalizar tentativa?</h2><p>Após finalizar, as respostas ficam disponíveis para revisão.</p>
  <div class="controls"><button class="primary" data-action="confirm-finish">Finalizar tentativa</button><button data-action="close-dialog">Voltar</button></div></dialog>`);
  renderAttempt();
}
async function performancePage() {
  const period=url.searchParams.get('periodo')||'30';
  const stats=await api('/stats?period='+encodeURIComponent(period));
  const areas=Object.entries(stats.bySubject).filter(([,row])=>row.answered);
  mount(intro('Desempenho','Indicadores calculados a partir das tentativas finalizadas.')+
  `<div class="controls">${[['30','30 dias'],['90','90 dias'],['year','Este ano'],['all','Todo o período']].map(([key,text])=>
      link('/desempenho?periodo='+key,text,'action '+(key===period?'primary':''))).join('')}${link('/relatorios','Relatórios')}${link('/conquistas','Conquistas')}</div>
    ${numbers(stats)}<div class="layout"><section class="panel"><h2>Volume nos últimos sete dias</h2>${sevenDays(stats)}</section>
    <section class="panel"><h2>Desempenho por matéria</h2>${areas.length?`<ul class="list">${areas.map(([name,row])=>`<li>${name} · ${row.correct}/${row.answered} acertos</li>`).join('')}</ul>`:empty('Sem dados por área.')}</section></div>`);
}
async function weekly(detail) {
  const { week }=await api('/stats?period=7');
  const heading=dayLabel(week.start)+' a '+dayLabel(week.end);
  const description=week.done+' de '+week.planned+' atividades concluídas';
  mount(detail?link('/relatorios','Voltar aos relatórios')+intro('Relatório da semana',heading)+
    `<div class="grid stats">${stat('Atividades',week.done+'/'+week.planned)}${stat('Atrasadas',week.late)}
      ${stat('Horas previstas',Math.floor(week.planned/2)+(week.planned%2?',5':'')+' h')}${stat('Precisão',percent(week.practice.accuracy))}</div>
    <section class="panel"><h2>Próxima ação</h2><p>${week.done<week.planned?'Retome a próxima atividade pendente.':'Veja sua próxima semana no cronograma.'}</p>${link('/cronograma','Abrir cronograma')}</section>`
    :intro('Relatórios semanais','O relatório usa o recorte de segunda a domingo.')+tile('/relatorios/semana-atual',heading,description));
}
async function achievementsPage() {
  const { achievements }=await api('/stats');
  mount(intro('Conquistas','Marcos liberados conforme sua atividade.')+`<div class="grid">${achievements.map(row=>
    `<article class="tile"><span class="tag">${row.unlocked?'Liberada':'Em progresso'}</span><h2>${row.title}</h2>
    <p>${row.description}</p><progress value="${Math.min(row.progress,row.target)}" max="${row.target}" aria-label="${row.title}"></progress><small>${row.progress}/${row.target}</small></article>`).join('')}</div>`);
}
async function settingsPage() {
  const settings=await api('/settings');
  mount(intro('Configurações','Ajuste seu perfil de estudo e a disponibilidade semanal.')+
  `<form class="panel" data-form="settings"><h2>Perfil de estudo</h2><div class="fields">
  <label>Nome<input name="name" maxlength="100" value="${escapeHtml(settings.name)}"></label>
  <label>Sobrenome<input name="surname" maxlength="100" value="${escapeHtml(settings.surname)}"></label>
  <label>Estados de interesse<input name="states" maxlength="100" value="${escapeHtml(settings.states)}"></label>
  <label>Provas-alvo, até cinco<input name="exams" maxlength="300" value="${escapeHtml(settings.exams.join(', '))}"></label>
  ${select('subject','Matéria prioritária',catalog.subjects,settings.subject)}
  ${select('tone','Tom',[['serio','Sério'],['irreverente','Irreverente']],settings.tone,'Selecione')}</div>
  <h2>Minutos por dia</h2><div class="fields">${weekdays.map((name,i)=>`<label>${name}<input type="number" name="day${i}" min="0" max="720" value="${settings.minutes[i]}" required></label>`).join('')}</div>
  <button class="primary">Salvar configurações</button></form>`);
}

main.addEventListener('submit',async event=>{
  event.preventDefault();
  const form=event.target;
  const button=event.submitter;
  if(button)button.disabled=true;
  try {
    const fields=Object.fromEntries(new FormData(form));
    switch(form.dataset.form) {
      case 'attempt': {
        const mode=fields.examMode?'exam':form.id==='filters'?'practice':'custom';
        const attempt=await api('/attempts','POST',{filters:fields,count:Number(fields.count||20),mode,title:fields.title||'Banco de questões'});
        location.href='/tentativas/'+attempt.id;
        break;
      }
      case 'comment':
        await api('/lessons/'+form.dataset.id+'/comments','POST',fields); await lesson(form.dataset.id); notice('Comentário publicado.'); break;
      case 'settings':
        await api('/settings','PUT',{...fields,exams:fields.exams.split(','),minutes:weekdays.map((_,i)=>Number(fields['day'+i]))});
        notice('Configurações salvas.'); break;
      case 'search': filterSummaries(form); break;
    }
  } catch(error) { notice(error.message); }
  finally { if(button)button.disabled=false; }
});

main.addEventListener('change',event=>{
  const control=event.target;
  if(control.closest('#filters')&&['subject','topic'].includes(control.name)) {
    const values=Object.fromEntries(new FormData(control.form));
    const form=control.form;
    if(control.name==='subject') values.topic='';
    values.subtopic='';
    renderFilters(values);
    form.elements[control.name]?.focus();
    return;
  }
  if(control.form?.dataset.form==='search') {
    if(control.name==='subject') {
      const pool=catalog.summaries.filter(item=>!control.value||item.subject===control.value);
      control.form.elements.topic.closest('label').outerHTML=select('topic','Assunto',distinct(pool.map(item=>item.topic)));
    }
    filterSummaries(control.form);
  }
});

main.addEventListener('input',event=>{
  if(event.target.name==='q'&&event.target.form?.dataset.form==='search') filterSummaries(event.target.form);
});

main.addEventListener('click',async event=>{
  const button=event.target.closest('button[data-action]');
  if(!button)return;
  const { action,id,stars,choice }=button.dataset;
  try {
    switch(action) {
      case 'activity':
      case 'lesson':
        button.disabled=true;
        await api('/progress','PUT',{kind:action,id,done:button.getAttribute('aria-pressed')!=='true'});
        await (action==='activity'?schedule():lesson(id)); notice('Progresso salvo.'); break;
      case 'materials': showMaterials(id); break;
      case 'rating':
        button.disabled=true; await api('/lessons/'+id+'/rating','PUT',{stars:Number(stars)}); await lesson(id); notice('Avaliação salva.'); break;
      case 'fullscreen': await document.querySelector('#reader').requestFullscreen(); break;
      case 'clear': renderFilters({}); break;
      case 'new-exam': document.querySelector('#new-exam').showModal(); break;
      case 'close-dialog': button.closest('dialog').close(); break;
      case 'finish': document.querySelector('#finish').showModal(); break;
      case 'confirm-finish':
        button.disabled=true; activeAttempt=await api('/attempts/'+activeAttempt.id+'/finish','PUT'); button.closest('dialog').close(); renderAttempt(); notice('Tentativa finalizada.'); break;
      case 'answer':
        button.disabled=true;
        activeAttempt=await api('/attempts/'+activeAttempt.id+'/answer','PUT',{questionId:activeAttempt.questions[questionNumber].id,choice:Number(choice)});
        renderAttempt(); break;
      case 'back': questionNumber--; renderAttempt(); break;
      case 'next': questionNumber++; renderAttempt(); break;
    }
  } catch(error) { notice(error.message); }
  finally { if(button.isConnected && ['activity','lesson','rating','answer','confirm-finish'].includes(action))button.disabled=false; }
});

const routes={
  '/':dashboard,'/dashboard':dashboard,'/cronograma':schedule,'/trilha':schedule,
  '/aulas':lessons,'/cursos':lessons,'/questoes':questionsPage,'/treinamento':training,
  '/resumos':summaries,'/explorar':summaries,'/explorar/apostilas':summaries,
  '/desempenho':performancePage,'/dashboard-banco':performancePage,'/relatorios':()=>weekly(false),
  '/relatorios/semana-atual':()=>weekly(true),'/conquistas':achievementsPage,'/configuracoes':settingsPage,
};
async function start() {
  catalog=await api('/catalog');
  for(const link of document.querySelectorAll('.shell a')) {
    const href=new URL(link.href).pathname;
    if(path===href||href!=='/'&&path.startsWith(href+'/')) link.setAttribute('aria-current','page');
  }
  if(Object.hasOwn(routes,path)) return routes[path]();
  const [,section,id]=path.split('/');
  if(section==='aulas'&&id)return lesson(id);
  if((section==='resumos'||section==='apostilas')&&id)return summary(id);
  if(section==='tentativas'&&id)return attemptPage(id);
  mount(intro('Página não encontrada')+link('/','Voltar ao início'));
}
start().catch(error=>mount(intro('Não foi possível abrir esta página',escapeHtml(error.message))+link('/','Voltar ao início')));
