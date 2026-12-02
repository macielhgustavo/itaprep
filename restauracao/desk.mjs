import { adaptivePanel, analytics, reviewCards } from './extras.mjs';
import { addDays, dateLabel, monday, reviewsFor, stats, today } from './study.mjs';
import { esc, empty, icon, pageHeading } from './ui.mjs';

const dateShort = date => dateLabel(date,{day:'numeric',month:'short'}).replace('.','');
const newTask = `<button class="primary" data-new-task>${icon('plus')} Nova atividade</button>`;
const lessonNames = state => Object.fromEntries(state.data.groups.flatMap(group=>group.items.map(item=>[item.key,item.title])));
const queue = (state, date) => reviewsFor(state.study,date,lessonNames(state));

const taskRow = task => `<li class="study-row"><button class="toggle" data-task-done="${esc(task.id)}" aria-pressed="${Boolean(task.doneDate)}" aria-label="${task.doneDate?'Reabrir':'Concluir'} ${esc(task.title)}">${icon('check')}</button><div class="row-body"><strong>${esc(task.title)}</strong><span>${esc(task.kind)} <b>·</b> ${task.minutes} min</span></div>${task.kind==='Aula'&&task.lesson?`<button data-open-lesson="${esc(task.lesson)}">Abrir</button>`:task.kind==='Questões'&&task.group?`<button data-practice-group="${esc(task.group)}">Praticar</button>`:task.kind==='Revisão'?'<a href="#revisoes" class="button">Revisar</a>':''}<button class="icon-button ghost" data-task-edit="${esc(task.id)}" aria-label="Editar ${esc(task.title)}">${icon('edit')}</button></li>`;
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
  const tasks=state.study.tasks.filter(task=>task.date===date);
  const due=queue(state,date).filter(row=>!row.done && row.due<=date);
  const totalLessons=state.data.groups.reduce((sum,group)=>sum+group.items.length,0);
  const finished=state.data.groups.reduce((sum,group)=>sum+group.items.filter(item=>state.progress[item.key]).length,0);
  const library=state.data.groups.flatMap(group=>group.items);
  const next=[...library].filter(item=>!state.progress[item.key] && state.study.playback[item.key]).sort((a,b)=>state.study.playback[b.key].updated-state.study.playback[a.key].updated)[0] ?? library.find(item=>!state.progress[item.key]);
  const cardCount=Object.values(state.study.cards).filter(card=>card.due<=date).length;
  const goal=state.study.preferences?.weekly ?? 0;
  const bySubject=new Map();
  for (const group of state.data.groups) {
    const row=bySubject.get(group.section) ?? {total:0,done:0};
    row.total+=group.items.length;
    row.done+=group.items.filter(item=>state.progress[item.key]).length;
    bySubject.set(group.section,row);
  }
  const goalDescription=goal?duration(summary.minutes)+' de '+duration(goal)+' na meta da semana':dateShort(summary.week)+' a '+dateShort(summary.end);
  return `<div class="page-head home-head"><div><p class="date-kicker">${dateLabel(date,{weekday:'long',day:'numeric',month:'long'})}</p><h1>Visão geral</h1><p>Planeje o dia, retome suas aulas e mantenha as revisões em dia.</p></div>${newTask}</div>
  <div class="metric-strip"><div><span>Atividades da semana</span><b>${summary.done}<small> / ${summary.planned}</small></b></div><div><span>Revisões a fazer</span><b>${due.length+cardCount}</b></div><div><span>Precisão na semana</span><b>${summary.answered?Math.round(summary.correct/summary.answered*100)+'%':'—'}</b></div><div><span>Aulas concluídas</span><b>${finished}${totalLessons?`<small> / ${totalLessons}</small>`:''}</b></div></div>
  <div class="dashboard-grid"><section class="panel">${sectionHeader('Cronograma de hoje','',nextLink('cronograma','Ver semana'))}${tasks.length ? list(tasks,taskRow) : empty('calendar','Seu dia ainda está livre','Adicione uma aula, um bloco de exercícios ou uma leitura.',newTask)}</section>
  <section class="panel">${sectionHeader('Atividade semanal',goalDescription,nextLink('desempenho','Detalhes'))}${weekChart(summary,date)}</section>
  <section class="panel">${sectionHeader('Fila de revisão','',nextLink('revisoes','Ver revisões'))}${cardCount?'<p class="dashboard-inline">'+cardCount+' questão(ões) para reavaliar · '+nextLink('revisoes','Abrir caderno')+'</p>':''}${due.length ? list(due.slice(0,3),dailyReview) : cardCount?'':empty('review','Nenhuma revisão para hoje','Quando você conclui uma atividade, agendamos revisões em 1, 7 e 30 dias.')}</section>
  <section class="panel">${sectionHeader('Retomar os estudos')}${next ? empty('play',next.title,'Continue pelo próximo conteúdo do acervo.',`<button class="button" data-open-lesson="${esc(next.key)}">Abrir aula ${icon('arrow')}</button>`) : empty('book',totalLessons?'Catálogo concluído':'Carregue seu acervo',totalLessons?'Você pode praticar questões ou retomar uma aula.':'Importe as aulas e apostilas recuperadas do BBF.',nextLink(totalLessons?'questoes':'importar',totalLessons?'Praticar':'Importar acervo'))}</section></div>`+adaptivePanel(state)+
    '<section class="panel">'+sectionHeader('Progresso por disciplina','',nextLink('desempenho','Ver detalhes'))+
    '<ul class="study-list">'+[...bySubject].map(([name,row])=>'<li class="study-row subject-progress"><strong>'+esc(name)+'</strong><progress aria-label="'+esc(name)+'" value="'+row.done+'" max="'+row.total+'"></progress><span>'+row.done+' / '+row.total+'</span></li>').join('')+'</ul></section>';
}

export function schedule(state) {
  const date=today();
  const start=state.week||monday(date);
  const days=Array.from({length:7},(_,i)=>addDays(start,i));
  const todayInWeek=days.includes(date);
  const selected=days.includes(state.selected)?state.selected:todayInWeek?date:start;
  const tasks=state.study.tasks.filter(task=>task.date===selected);
  const planned = '<div class="actions"><button data-preferences>Disponibilidade e metas</button><button data-generate-plan>Planejar 7 dias</button>'+newTask+'</div>';
  const mode=state.calendarMode || 'semana';
  const selector='<div class="segment" aria-label="Formato do calendário">'+[['dia','Dia'],['semana','Semana'],['mes','Mês']].map(([key,label])=>'<button data-calendar-mode="'+key+'" aria-pressed="'+(mode===key)+'">'+label+'</button>').join('')+'</div>';
  const first=selected.slice(0,7)+'-01';
  const nextMonth=new Date(first+'T12:00:00Z');
  nextMonth.setUTCMonth(nextMonth.getUTCMonth()+1);
  const monthLength=new Date(+nextMonth-86400000).getUTCDate();
  const visible=mode==='mes'?Array.from({length:monthLength},(_,i)=>addDays(first,i)):mode==='dia'?[selected]:days;
  const movement=mode==='mes'?32:mode==='dia'?1:7;
  return pageHeading('Cronograma','Distribua suas aulas, leituras e questões.',planned)+selector+
    `<section class="panel calendar">${sectionHeader(esc(dateLabel(selected,{month:'long',year:'numeric'})),mode==='semana'?esc(dateShort(start)+' – '+dateShort(days.at(-1))):'',`<div class="actions"><button class="icon-button" data-week="${-movement}" aria-label="Período anterior">${icon('left')}</button><button data-week="0">Hoje</button><button class="icon-button" data-week="${movement}" aria-label="Próximo período">${icon('right')}</button></div>`)}<div class="calendar-grid">${visible.map(day=>{
      const number=state.study.tasks.filter(task=>task.date===day).length;
      return `<button data-day="${day}" aria-pressed="${day===selected}" aria-label="${dateLabel(day,{weekday:'long',day:'numeric',month:'long'})}${day===date?', hoje':''}"><span>${dateLabel(day,{weekday:'short'}).replace('.','')}</span><b>${Number(day.slice(-2))}</b><small>${number?number+' '+(number===1?'atividade':'atividades'):'—'}</small></button>`;
    }).join('')}</div></section>
    <section class="panel">${sectionHeader(esc(dateLabel(selected,{weekday:'long',day:'numeric',month:'long'})),tasks.length?tasks.filter(task=>task.doneDate).length+' de '+tasks.length+' concluídas':'')}${tasks.length?list(tasks,taskRow):empty('calendar','Nenhuma atividade neste dia','Escolha uma matéria ou defina um bloco de estudo.',`<button class="button" data-new-task="${selected}">${icon('plus')} Agendar neste dia</button>`)}</section>`;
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
    <label class="file-label">Tipo de atividade<select name="kind">${['Aula','Questões','Leitura','Estudo livre','Revisão'].map(kind=>`<option ${initial.kind===kind?'selected':''}>${kind}</option>`).join('')}</select></label>
    <p id="form-error" class="form-error" role="alert"></p>
    <div class="dialog-actions">${task?`<button class="remove-action ghost" type="button" data-remove-task="${esc(task.id)}">Remover atividade</button>`: ''}<button type="button" data-close-dialog>Cancelar</button><button class="primary">Salvar atividade</button></div></form>`;
}
