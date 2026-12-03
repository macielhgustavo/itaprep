import { clock, byTime } from './calendar.mjs';
import { disciplineLabel, discipline } from './design.mjs';
import { taskAction } from './planner-view.mjs';
import { adaptivePanel, analytics, reviewCards } from './extras.mjs';
import { addDays, dateLabel, monday, reviewsFor, stats, today } from './study.mjs';
import { esc, empty, icon, pageHeading } from './ui.mjs';

const dateShort = date => dateLabel(date,{day:'numeric',month:'short'}).replace('.','');
const newTask = `<button class="primary" data-new-task>${icon('plus')} Nova atividade</button>`;
const lessonNames = state => Object.fromEntries(state.data.groups.flatMap(group=>group.items.map(item=>[item.key,item.title])));
const queue = (state, date) => reviewsFor(state.study,date,lessonNames(state));

const taskRow = task => `<li class="study-row"><button class="toggle" data-task-done="${esc(task.id)}" aria-pressed="${Boolean(task.doneDate)}" aria-label="${task.doneDate?'Reabrir':'Concluir'} ${esc(task.title)}">${icon('check')}</button><div class="row-body"><strong>${esc(task.title)}</strong><span>${esc(task.kind)} <b>·</b> ${task.minutes} min</span></div>${taskAction(task)}<button class="icon-button ghost" data-task-edit="${esc(task.id)}" aria-label="Editar ${esc(task.title)}">${icon('edit')}</button></li>`;
const list = (rows, render) => '<ul class="study-list">'+rows.map(render).join('')+'</ul>';
const sectionHeader = (title,detail='',action='') => `<div class="section-head"><div><h2>${title}</h2>${detail?'<p>'+detail+'</p>':''}</div>${action}</div>`;
const nextLink = (route,label) => `<a class="text-link" href="#${route}">${label} ${icon('arrow')}</a>`;
const duration = mins => mins<60 ? mins+' min' : Math.floor(mins/60)+' h'+(mins%60?' '+(mins%60)+' min':'');

function weekChart(summary,date) {
  const scale=Math.max(4,...summary.days.map(day=>day.count));
  return `<div class="chart" aria-label="Atividades registradas por dia">${summary.days.map(day=>
    `<div class="chart-cell"><span class="bar-space"><progress aria-label="${esc(dateLabel(day.date,{weekday:'long'}))}: ${day.count} atividades" class="${day.date===date?'current':''}" value="${day.count}" max="${scale}"></progress></span><small>${dateLabel(day.date,{weekday:'short'}).replace('.','')}</small></div>`).join('')}</div>`;
}

function dailyReview(row) {
  return `<li class="study-row"><span class="review-dot">${icon('review')}</span><div class="row-body"><strong>${esc(row.title)}</strong><span>D+${row.delay} <b>·</b> ${row.overdue?'Venceu em ':'Prevista para '}${dateShort(row.due)}</span></div>${row.lesson?`<button class="ghost compact" data-open-lesson="${esc(row.lesson)}">Ver aula</button>`:''}<button class="toggle" data-review-done="${esc(row.id)}" aria-label="${row.done?'Reabrir':'Concluir'} revisão de ${esc(row.title)}" aria-pressed="${Boolean(row.done)}">${icon('check')}</button></li>`;
}

export function dashboard(state) {
  const date=today();
  const summary=stats(state.study,date);
  const tasks=state.study.tasks.filter(task=>task.date===date).sort(byTime);
  const next=tasks.find(task=>!task.doneDate&&task.kind!=='Compromisso');
  const due=queue(state,date).filter(row=>!row.done&&row.due<=date);
  const cards=Object.values(state.study.cards).filter(card=>card.due<=date).length;
  const done=tasks.filter(task=>task.doneDate).length;
  const groups=new Map(state.data.groups.map(group=>[group.id,group]));
  const recent=state.data.groups.flatMap(group=>group.items).filter(item=>state.study.playback[item.key]&&!state.progress[item.key]).sort((a,b)=>state.study.playback[b.key].updated-state.study.playback[a.key].updated)[0];
  const subject=groups.get(next?.group)?.section;
  const resume=state.study.guidedSession?.steps?.length&&!state.study.guidedSession.ended;
  const guided='<a class="button primary" href="#guiado">'+(resume?'Retomar meu estudo':'Começar meu estudo')+'</a>';
  return '<div class="page-head home-head"><div><p class="date-kicker">'+esc(dateLabel(date,{weekday:'long',day:'numeric',month:'long'}))+'</p><h1>Visão geral</h1></div>'+
     '<a class="button" href="#cronograma">Abrir cronograma</a></div>'+
    '<div class="day-board"><section class="next-study"><p>Próxima atividade</p><h2>'+esc(next?.title??(recent?'Continue de onde parou':'Seu dia está livre'))+'</h2>'+
    (next?'<div class="next-meta">'+(subject?disciplineLabel(subject):'')+'<span>'+esc(next.kind)+' · '+duration(next.minutes)+(Number.isInteger(next.start)?' · '+clock(next.start):'')+'</span></div><div class="actions">'+guided+'<button data-focus-start="'+date+'">Abrir sessão do cronograma</button></div>':
    recent?'<div class="actions">'+guided+'<button data-open-lesson="'+esc(recent.key)+'">'+esc(recent.title)+'</button></div>':'<p>Escolha um tempo para começar a estudar.</p>'+guided)+
    '</section><section class="day-status"><div><span>Blocos concluídos hoje</span><strong>'+done+' <small>/ '+tasks.length+'</small></strong><progress value="'+done+'" max="'+Math.max(1,tasks.length)+'" aria-label="Progresso do dia"></progress></div><div><span>Revisões pendentes</span><strong>'+ (due.length+cards)+'</strong>'+nextLink('revisoes','Revisar conteúdos')+'</div></section></div>'+
    '<div class="day-columns"><section class="panel">'+sectionHeader('Agenda de hoje','',nextLink('cronograma','Ver semana'))+(tasks.length?list(tasks,taskRow):empty('calendar','Nenhuma atividade','O plano aparecerá aqui quando você agendar os estudos.'))+'</section>'+
    '<section class="panel">'+sectionHeader('Atividade na semana',dateShort(summary.week)+' – '+dateShort(summary.end),nextLink('desempenho','Desempenho'))+weekChart(summary,date)+'</section></div>'+
    adaptivePanel(state);
}

export function revisions(state) {
  const date=today();
  const all=queue(state,date);
  const due=all.filter(row=>!row.done && row.due<=date);
  const upcoming=all.filter(row=>!row.done && row.due>date);
  const done=all.filter(row=>row.done).sort((a,b)=>b.done.localeCompare(a.done));
  const active=state.reviewFilter;
  const rows=active==='feitas'?done:active==='proximas'?upcoming:due;
  const labels={pendentes:'Para fazer',proximas:'Próximas',feitas:'Concluídas'};
  const counts={pendentes:due.length,proximas:upcoming.length,feitas:done.length};
  return pageHeading('Revisões','Revise erros de questões e retome aulas e atividades no prazo.')+reviewCards(state)+
    `<div class="segment" aria-label="Filtrar revisões">${Object.entries(labels).map(([key,label])=>`<button data-review-filter="${key}" aria-pressed="${active===key}">${label} <span>${counts[key]}</span></button>`).join('')}</div>
    <section class="panel">${sectionHeader(labels[active])}${rows.length?list(rows,dailyReview):empty('review',active==='pendentes'?'Tudo em dia por aqui':'Nenhuma revisão nesta lista',active==='pendentes'?'Novas revisões aparecem quando chega a data programada.':'Conclua uma aula ou atividade para iniciar um ciclo de revisão.',nextLink('cronograma','Abrir cronograma'))}</section>`;
}

export function performance(state) {
  const date=today();
  const summary=stats(state.study,date);
  return pageHeading('Desempenho','Veja o que você concluiu e como foi a prática nesta semana.')+
    `<div class="metric-strip"><div><span>Atividades concluídas</span><b>${summary.done}</b></div><div><span>Tempo de estudo</span><b>${duration(summary.minutes)}</b></div><div><span>Questões respondidas</span><b>${summary.answered}</b></div><div><span>Acertos</span><b>${summary.correct}</b></div></div>
    <section class="panel">${sectionHeader('Atividade semanal',dateShort(summary.week)+' a '+dateShort(summary.end))}${weekChart(summary,date)}</section>`+analytics(state);
}

export function taskDialog(state, id, date) {
  const task=state.study.tasks.find(row=>row.id===id);
  const initial=task||{title:'',date:date||state.selected||today(),kind:'Estudo livre',minutes:30};
  return `<form id="task-form" data-edit="${esc(task?.id)}"><header><h2 id="task-title">${task?'Editar atividade':'Nova atividade'}</h2><button class="icon-button ghost" type="button" data-close-dialog aria-label="Fechar">×</button></header>
    <label class="file-label">Título<input name="title" maxlength="120" value="${esc(initial.title)}" required autofocus placeholder="Ex.: Cinemática · exercícios"></label>
    <div class="form-grid"><label class="file-label">Data<input type="date" name="date" value="${initial.date}" required></label><label class="file-label">Duração em minutos<input type="number" name="minutes" min="5" max="360" step="1" value="${initial.minutes}" required></label></div>
    <div class="form-grid"><label class="file-label">Início<input name="start" type="time" value="${Number.isInteger(initial.start)?clock(initial.start):''}"></label><label class="check-line"><input type="checkbox" name="fixed" ${initial.fixed?'checked':''}> Compromisso fixo</label></div>
    <label class="file-label">Tipo de atividade<select name="kind">${['Aula','Questões','Leitura','Estudo livre','Revisão','Compromisso'].map(kind=>`<option ${initial.kind===kind?'selected':''}>${kind}</option>`).join('')}</select></label>
    <label class="file-label">Disciplina<select name="subject"><option value="">Sem disciplina</option>${[...new Set(state.data.groups.map(group=>group.section))].map(subject=>'<option '+(initial.subject===subject?'selected ':'')+'value="'+esc(subject)+'">'+esc(subject)+'</option>').join('')}</select></label>
    <p id="form-error" class="form-error" role="alert"></p>
    <div class="dialog-actions">${task?`<button class="remove-action ghost" type="button" data-remove-task="${esc(task.id)}">Remover atividade</button>`: ''}<button type="button" data-close-dialog>Cancelar</button><button class="primary">Salvar atividade</button></div></form>`;
}
