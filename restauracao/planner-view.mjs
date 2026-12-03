import { dayNames, studyTime, timeInput, weekRange } from './planner.mjs';
import { addDays, dateLabel, monday, today } from './study.mjs';
import { bounds, byTime, clock, isStudy, isTimed, liveMinute } from './calendar.mjs';
import { discipline, disciplineLabel } from './design.mjs';
import { empty, esc, icon, pageHeading } from './ui.mjs';

const shortDate=key=>dateLabel(key,{day:'numeric',month:'short'}).replace('.','');
const capitalize=text=>text.charAt(0).toUpperCase()+text.slice(1);
const sumMinutes=rows=>rows.reduce((sum,row)=>sum+row.minutes,0);
const labelDay=date=>capitalize(dateLabel(date,{weekday:'long',day:'numeric',month:'long'}));
const kindOptions=['Aula','Questões','Revisão','Leitura','Estudo livre','Intervalo','Compromisso'];
const subjectOf=(task,groups)=>task.subject||groups.get(task.group)?.section||'';
const calendarButtons=[['dia','Hoje'],['semana','Semana'],['mes','Mês'],['agenda','Agenda'],['roadmap','Roadmap']];

export function taskAction(task,label) {
  if (task.kind==='Aula'&&task.lesson) return '<button data-open-lesson="'+esc(task.lesson)+'">'+(label||'Abrir aula')+'</button>';
  if (task.questionIds?.length) return '<a class="button" href="#questoes/plano/'+encodeURIComponent(task.id)+'">'+
    (label||(task.kind==='Revisão'?'Revisar ':'Resolver ')+task.questionIds.length+(task.questionIds.length===1?' questão':' questões'))+'</a>';
  if (task.kind==='Questões'&&task.group) return '<button data-practice-group="'+esc(task.group)+'">'+(label||'Praticar')+'</button>';
  if (task.kind==='Revisão') return '<a href="#revisoes" class="button">'+(label||'Revisar')+'</a>';
  return '';
}

function stat(label,value) {
  return '<div><span>'+label+'</span><strong>'+value+'</strong></div>';
}

function weeklyStrip(rows,prefs,groups) {
  const study=rows.filter(row=>isStudy(row)&&row.kind!=='Compromisso');
  const planned=sumMinutes(study);
  const actual=study.reduce((sum,row)=>sum+(row.actualMinutes??0),0);
  const occupied=sumMinutes(rows);
  const available=prefs?.minutes.reduce((sum,value)=>sum+value,0)??0;
  const split=new Map();
  for(const row of study) {
    const subject=subjectOf(row,groups);
    if(subject) split.set(subject,(split.get(subject)??0)+row.minutes);
  }
  const summary='<dl class="week-stats">'+stat('Planejado',studyTime(planned))+stat('Estudado na sessão',studyTime(actual))+
    stat('Disponível',available?studyTime(Math.max(0,available-occupied)):'—')+
    stat('Aulas',study.filter(row=>row.kind==='Aula').length)+stat('Questões',study.reduce((sum,row)=>sum+(row.questionIds?.length??0),0))+
    stat('Revisões',study.filter(row=>row.kind==='Revisão'&&!row.doneDate).length)+'</dl>';
  return '<section class="week-report" aria-label="Resumo da semana">'+summary+
    (split.size?'<div class="subject-distribution">'+[...split].map(([subject,minutes])=>'<div>'+disciplineLabel(subject)+'<progress data-subject="'+discipline(subject)[0]+'" value="'+minutes+'" max="'+planned+'" aria-label="'+esc(subject)+'"></progress><small>'+studyTime(minutes)+'</small></div>').join('')+'</div>':'')+'</section>';
}

function gridBlock(task,subject,selected) {
  const slot=clock(task.start)+'–'+clock(task.start+task.minutes);
  return '<article class="time-block" data-block="'+esc(task.id)+'" data-subject="'+discipline(subject)[0]+'" data-start="'+task.start+'" data-length="'+task.minutes+'" title="'+esc(task.title+' · '+slot)+'"'+(task.doneDate?' data-done-block':'')+(task.minutes<20?' data-short-block':'')+'>'+
    '<button draggable="'+(!task.doneDate)+'" data-inspect="'+esc(task.id)+'" class="time-block-open" aria-label="'+esc(task.title+', '+task.kind+', '+slot+(subject?', '+subject:''))+'">'+
    '<span>'+icon(task.doneDate?'check':discipline(subject)[1])+slot+'</span><strong>'+esc(task.title)+'</strong><small>'+esc(task.kind+(subject?' · '+subject:'')+' · '+task.minutes+' min')+'</small></button>'+
    '<label class="block-select"><input type="checkbox" data-select-block="'+esc(task.id)+'" aria-label="Selecionar '+esc(task.title)+'" '+(selected?'checked':'')+'></label>'+
    (!task.doneDate?'<button class="resize-handle" data-resize="'+esc(task.id)+'" aria-label="Alterar duração de '+esc(task.title)+'" title="Arraste para alterar a duração"></button>':'')+'</article>';
}

function timetable(rows, dates,state,groups) {
  const timed=rows.filter(isTimed);
  const defaults=dates.filter(day=>state.study.preferences?.minutes[weekRange(day).indexOf(day)]).map(day=>bounds(state.study.preferences,day).start);
  const start=Math.floor(Math.min(...timed.map(row=>row.start),...defaults,480)/60)*60;
  const end=Math.ceil(Math.max(...timed.map(row=>row.start+row.minutes),start+300,780)/60)*60;
  const actual=today();
  const minute=liveMinute();
  const ticks=Array.from({length:(end-start)/60},(_,i)=>'<span>'+clock(start+i*60)+'</span>').join('');
  const headers=dates.map(day=>'<button class="week-day" data-open-day="'+day+'" '+(day===actual?'aria-current="date"':'')+'><span>'+esc(dateLabel(day,{weekday:'short'}).replace('.',''))+'</span><b>'+Number(day.slice(-2))+'</b></button>').join('');
  return '<section class="timeline" aria-label="Calendário com horários"><div class="timeline-scroll" tabindex="0"><div class="timeline-inner" data-grid-start="'+start+'" data-grid-end="'+end+'"><div class="timeline-head"><small>BRT</small>'+headers+'</div><div class="timeline-body"><div class="timeline-ruler">'+ticks+'</div>'+
    dates.map(day=>'<div class="timeline-day" data-drop-day="'+day+'">'+(day===actual&&minute>=start&&minute<end?'<i class="time-now" data-live="'+minute+'" aria-label="Horário atual"></i>':'')+
      timed.filter(row=>row.date===day).map(row=>gridBlock(row,subjectOf(row,groups),state.calendarSelection?.has(row.id))).join('')+'</div>').join('')+'</div></div></div></section>';
}

function agendaRows(rows,groups,selection) {
  return '<ol class="planner-agenda">'+rows.map(task=>{
    const subject=subjectOf(task,groups);
    const current=task.date===today()&&isTimed(task)&&!task.doneDate&&task.start<=liveMinute()&&liveMinute()<task.start+task.minutes;
    return '<li class="planner-agenda-row" '+(current?'data-current':'')+'><span class="agenda-clock">'+(isTimed(task)?clock(task.start):'—')+'</span><input type="checkbox" data-select-block="'+esc(task.id)+'" aria-label="Selecionar '+esc(task.title)+'" '+(selection?.has(task.id)?'checked':'')+'>'+
      '<button class="agenda-open" data-inspect="'+esc(task.id)+'"><strong>'+esc(task.title)+'</strong><span>'+esc(task.kind)+' · '+task.minutes+' min'+(current?' · Em andamento':'')+'</span></button>'+
      (subject?disciplineLabel(subject):'')+'<button class="toggle" data-task-done="'+esc(task.id)+'" aria-pressed="'+Boolean(task.doneDate)+'" aria-label="'+(task.doneDate?'Reabrir ':'Concluir ')+esc(task.title)+'">'+icon('check')+'</button></li>';
  }).join('')+'</ol>';
}

function monthView(state,selected,rows) {
  const month=new Date(selected.slice(0,7)+'-01T12:00:00Z');
  const first=month.toISOString().slice(0,10);
  const offset=(month.getUTCDay()+6)%7;
  month.setUTCMonth(month.getUTCMonth()+1);
  const length=new Date(+month-86400000).getUTCDate();
  return '<div class="planner-month">'+dayNames.map(day=>'<span>'+day.slice(0,3)+'</span>').join('')+'<span></span>'.repeat(offset)+
    Array.from({length},(_,i)=>{
      const day=addDays(first,i);
      const activities=rows.filter(task=>task.date===day&&isStudy(task));
      return '<button data-open-day="'+day+'" '+(day===today()?'aria-current="date"':'')+'><b>'+(i+1)+'</b><small>'+(activities.length?activities.filter(task=>task.doneDate).length+'/'+activities.length:'—')+'</small></button>';
    }).join('')+'</div>';
}

function roadmap(state) {
  const prefs=state.study.preferences;
  const groups=state.data.groups.filter(group=>group.section!=='Bônus'&&(!prefs?.subjects?.length||prefs.subjects.includes(group.section)));
  const known=new Set(prefs?.known??[]);
  const left=groups.flatMap(group=>group.items).filter(item=>!state.progress[item.key]&&!known.has(item.key));
  const days=prefs?.examDate?Math.max(0,Math.round((Date.parse(prefs.examDate)-Date.parse(today()))/86400000)):null;
  const remainder=days===null?0:days%7;
  const startDay=weekRange(today()).indexOf(today());
  const remaining=Array.from({length:remainder},(_,i)=>prefs?.minutes?.[(startDay+i)%7]??0).reduce((a,b)=>a+b,0);
  const capacity=days===null?null:Math.floor(days/7)*(prefs?.weekly??0)+Math.min(prefs?.weekly??0,remaining);
  const first=groups.filter(group=>group.items.some(item=>!state.progress[item.key]&&!known.has(item.key)));
  return '<section class="roadmap"><div class="roadmap-intro"><h2>'+left.length+' aulas a estudar</h2><p>'+(days===null?'Informe a data da prova para projetar a cobertura.':days+' dias até a prova · '+studyTime(capacity)+' estimados pela meta semanal.')+'</p>'+
    (capacity!==null&&capacity<left.length*25?'<p class="roadmap-warning">A carga estimada pode ser insuficiente para cobrir todas as aulas e praticar. Priorize fundamentos, erros e as disciplinas mais importantes para você.</p>':'')+'</div>'+
    first.map(group=>{
      const completed=group.items.filter(item=>state.progress[item.key]||known.has(item.key)).length;
      const next=group.items.find(item=>!state.progress[item.key]&&!known.has(item.key));
      return '<div class="roadmap-row">'+disciplineLabel(group.section)+'<div><strong>'+esc(group.title)+'</strong><p>'+esc(next?.title)+'</p></div><progress max="'+group.items.length+'" value="'+completed+'" aria-label="Progresso do módulo"></progress><button data-open-lesson="'+esc(next?.key)+'">Abrir próxima aula</button></div>';
    }).join('')+'</section>';
}

function details(state,task,groups) {
  if(!task) return '';
  const group=groups.get(task.group);
  const subject=subjectOf(task,groups);
  const lesson=group?.items.find(item=>item.key===task.lesson);
  const modules=state.data.groups.filter(item=>item.section===group?.section);
  const previous=modules[modules.findIndex(item=>item.id===group?.id)-1]?.title;
  const progress=task.lesson?Number(Boolean(state.progress[task.lesson])):new Set(state.study.attempts.filter(row=>row.session===task.id).map(row=>row.question)).size;
  return '<aside class="activity-detail" aria-labelledby="block-title"><header><div>'+disciplineLabel(subject,subject||task.kind)+'<h2 id="block-title">'+esc(task.title)+'</h2></div><button class="icon-button ghost" data-close-inspector aria-label="Fechar detalhes">'+icon('close')+'</button></header>'+
    '<p class="activity-context">'+esc(task.kind)+' · '+(task.doneDate?'Concluído':'Pendente')+(group?' · '+esc(group.title):'')+'</p>'+
    (task.reason?'<p class="plan-reason">'+esc(task.reason)+'</p>':'')+
    (lesson?'<p>Conteúdo associado: '+esc(lesson.title)+'</p>':'')+
    (previous?'<p>Módulo anterior: '+esc(previous)+'</p>':'')+
    (task.questionIds?.length?'<p>'+progress+' de '+task.questionIds.length+' questões respondidas neste bloco</p>':'')+
    '<form id="block-form" data-id="'+esc(task.id)+'"><label class="file-label">Título<input name="title" maxlength="120" value="'+esc(task.title)+'" required></label>'+
    '<label class="file-label">Data<input name="date" type="date" value="'+task.date+'" required></label><div class="form-grid"><label class="file-label">Início<input name="start" type="time" value="'+(isTimed(task)?clock(task.start):'')+'"></label>'+
    '<label class="file-label">Duração em minutos<input name="minutes" type="number" min="5" max="360" value="'+task.minutes+'" required></label></div>'+
    '<label class="check-line"><input type="checkbox" name="fixed" '+(task.fixed?'checked':'')+'> Proteger horário e duração</label>'+
    '<p class="form-error" id="block-error" role="alert"></p><button>Salvar alterações</button></form>'+
    '<div class="activity-actions">'+taskAction(task,'Iniciar atividade')+
    '<button data-task-done="'+esc(task.id)+'" aria-pressed="'+Boolean(task.doneDate)+'">'+(task.doneDate?'Reabrir':'Concluir')+'</button>'+
    '<button data-slot-action="tomorrow" data-slot-id="'+esc(task.id)+'">Amanhã</button><button data-slot-action="next" data-slot-id="'+esc(task.id)+'">Próximo horário</button>'+
    '<button data-slot-action="duplicate" data-slot-id="'+esc(task.id)+'">Duplicar</button><button data-slot-action="delete" data-slot-id="'+esc(task.id)+'">Excluir</button></div></aside>';
}

export function schedule(state) {
  const date=today();
  const selected=state.selected||date;
  const start=monday(selected);
  const dates=weekRange(start);
  const groups=new Map(state.data.groups.map(group=>[group.id,group]));
  const all=state.study.tasks;
  const week=all.filter(task=>dates.includes(task.date)).sort(byTime);
  const filtered=all.filter(task=>(!state.calendarSubject||subjectOf(task,groups)===state.calendarSubject)&&(!state.calendarKind||task.kind===state.calendarKind)).sort(byTime);
  const rows=filtered.filter(task=>dates.includes(task.date));
  const mode=state.calendarMode||'semana';
  const selectedRows=filtered.filter(task=>task.date===selected);
  const title=mode==='mes'?capitalize(dateLabel(selected,{month:'long',year:'numeric'})):mode==='dia'?labelDay(selected):shortDate(start)+' – '+shortDate(addDays(start,6));
  const count=state.calendarSelection?.size??0;
  const select=(id,label,options,value)=>'<label><span class="sr-only">'+label+'</span><select id="'+id+'" aria-label="'+label+'"><option value="">'+label+'</option>'+
    options.map(option=>'<option '+(option===value?'selected ':'')+'value="'+esc(option)+'">'+esc(option)+'</option>').join('')+'</select></label>';
  const helpLabel=state.study.preferences?.startTimes?'Ajustar plano':'Montar meu plano';
  const create='<button class="primary" data-generate-plan>'+icon('sliders')+' '+helpLabel+'</button>';
  const top=pageHeading('Cronograma','Planejamento de estudos','<div class="actions planner-top"><button data-new-task="'+selected+'">'+icon('plus')+' Atividade</button>'+create+'</div>');
  const filters=select('calendar-subject','Disciplinas',[...new Set([...groups.values()].map(group=>group.section))],state.calendarSubject)+select('calendar-kind','Atividades',kindOptions,state.calendarKind);
  const controls='<div class="planner-controls"><div class="planner-tabs" aria-label="Visualizações">'+calendarButtons.map(([key,label])=>'<button data-calendar-mode="'+key+'" aria-pressed="'+(mode===key)+'">'+label+'</button>').join('')+'</div><div class="planner-tools">'+filters+
    '<button class="icon-button" data-history="undo" title="Desfazer" aria-label="Desfazer" '+(!state.study.agendaHistory?.past?.length?'disabled':'')+'>'+icon('undo')+'</button>'+
    '<button class="icon-button" data-history="redo" title="Refazer" aria-label="Refazer" '+(!state.study.agendaHistory?.future?.length?'disabled':'')+'>'+icon('redo')+'</button></div></div>';
  const period='<header class="planner-period"><div class="actions"><button class="icon-button" data-week="-'+(mode==='dia'?1:7)+'" aria-label="Período anterior">'+icon('left')+'</button><button data-week="0">Hoje</button><button class="icon-button" data-week="'+(mode==='dia'?1:7)+'" aria-label="Próximo período">'+icon('right')+'</button><h2>'+esc(title)+'</h2></div>'+
    '<div class="actions">'+(state.study.preferences?.startTimes?'<button data-replan>Reorganizar meu plano</button>':'')+(selectedRows.some(row=>!row.doneDate&&row.kind!=='Compromisso')?'<button class="primary" data-focus-start="'+selected+'">Começar meu dia</button>':'')+'</div></header>';
  let content='';
  if(mode==='semana') {
    const untimed=rows.filter(task=>!isTimed(task));
    content=timetable(rows,dates,state,groups)+(untimed.length?'<section class="planner-unslotted"><h3>Sem horário</h3>'+agendaRows(untimed,groups,state.calendarSelection)+'</section>':'');
  } else if(mode==='mes') content=monthView(state,selected,filtered);
  else if(mode==='roadmap') content=roadmap(state);
  else {
    const list=mode==='dia'?selectedRows:rows;
    const days=[...new Set(list.map(task=>task.date))];
    content=days.length?days.map(day=>'<section class="planner-list-day"><h3>'+esc(labelDay(day))+'</h3>'+agendaRows(list.filter(row=>row.date===day),groups,state.calendarSelection)+'</section>').join(''):empty('calendar','Nenhuma atividade neste período','Escolha outros filtros ou monte o seu plano.',create);
  }
  return top+weeklyStrip(week,state.study.preferences,groups)+'<div class="planner-main '+(state.inspectedBlock?'has-inspector':'')+'"><div class="planner-board">'+controls+period+
    (count?'<div class="planner-selection"><b>'+count+' selecionado(s)</b><button data-batch="duplicate">Duplicar</button><button data-batch="delete">Excluir</button><button data-batch="clear">Limpar</button></div>':'')+content+
    '</div>'+details(state,all.find(task=>task.id===state.inspectedBlock),groups)+'</div>';
}

const option=(value,label,selected)=>'<option value="'+esc(value)+'" '+(selected?'selected':'')+'>'+esc(label)+'</option>';

export function planDialog(state) {
  const date=today();
  const first=monday(date);
  const following=addDays(first,7);
  const viewed=state.selected?monday(state.selected):first;
  const setup=state.study.preferences??{goal:'Fundamentos',weekly:1200,minutes:[180,180,240,180,180,240,0]};
  const weeks=[first,following,...(viewed>following?[viewed]:[])];
  const selected=viewed>first?viewed:date===first?first:following;
  const subjects=[...new Set(state.data.groups.filter(group=>group.section!=='Bônus').map(group=>group.section))];
  const catalog=state.data.groups.flatMap(group=>group.items.map(item=>({...item,group}))).filter(item=>item.group.section!=='Bônus');
  return '<form id="plan-form"><header><div><h2 id="task-title">Configurar planejamento</h2><p>Objetivo, disponibilidade e prévia dos blocos.</p></div><button class="icon-button ghost" type="button" data-close-dialog aria-label="Fechar">'+icon('close')+'</button></header>'+
    '<div class="plan-steps" aria-label="Etapas"><span data-stage-label="0" aria-current="step">Objetivo</span><span data-stage-label="1">Disponibilidade</span><span data-stage-label="2">Prévia</span></div>'+
    '<section data-plan-stage="0"><div class="plan-settings-top"><label class="file-label">Objetivo<select name="goal" aria-label="Objetivo">'+['Fundamentos','ENEM','ITA / IME','ITA','IME','EsPCEx','AFA','EEAR','ESA','Outro vestibular','Personalizado'].map(goal=>option(goal,goal,goal===setup.goal)).join('')+
    '</select></label><label class="file-label">Nome do objetivo<input name="customGoal" maxlength="100" value="'+esc(setup.customGoal)+'" placeholder="Se personalizado"></label><label class="file-label">Data da prova<input type="date" name="examDate" value="'+esc(setup.examDate)+'"></label></div>'+
    '<div class="subject-setup">'+subjects.map((subject,i)=>'<div data-subject="'+discipline(subject)[0]+'"><label class="check-line"><input name="subject'+i+'" type="checkbox" value="'+esc(subject)+'" '+(!setup.subjects?.length||setup.subjects.includes(subject)?'checked':'')+'>'+disciplineLabel(subject)+'</label><label class="file-label">Nível em '+esc(subject)+'<select name="level'+i+'">'+[['1','Fundamentos'],['3','Intermediário'],['5','Avançado']].map(([v,l])=>option(v,l,Number(v)===(setup.subjectLevels?.[subject]??1))).join('')+
    '</select></label><label class="check-line"><input type="checkbox" name="priority'+i+'" '+(setup.priorities?.includes(subject)?'checked':'')+'> Priorizar</label></div>').join('')+'</div>'+
    '<details class="known-lessons"><summary>Conteúdos já estudados'+(setup.known?.length?' ('+setup.known.length+')':'')+'</summary><label class="file-label">Filtrar aulas estudadas<input type="search" data-known-search placeholder="Digite um tema"></label><div class="known-catalog">'+catalog.map(item=>'<label class="check-line" data-known-item><input name="known" type="checkbox" value="'+esc(item.key)+'" '+(setup.known?.includes(item.key)?'checked':'')+'>'+esc(item.group.section+' · '+item.title)+'</label>').join('')+'</div></details></section>'+
    '<section data-plan-stage="1" hidden><div class="plan-settings-top"><label class="file-label">Horas por semana<input name="weeklyHours" inputmode="decimal" value="'+timeInput(setup.weekly||1200)+'"></label><label class="file-label">Duração preferida<select name="blockMinutes">'+[25,35,45,60,75].map(n=>option(n,n+' min',n===(setup.blockMinutes??45))).join('')+'</select></label>'+
    '<label class="file-label">Semana do plano<select name="week">'+weeks.map(week=>option(week,(week===first?'Esta semana':week===following?'Próxima semana':'Semana selecionada')+' · '+shortDate(week),week===selected)).join('')+'</select></label></div>'+
    '<div class="availability-grid">'+dayNames.map((day,i)=>{
      const time=setup.minutes[i]??0;
      return '<div class="availability-row"><label class="check-line"><input type="checkbox" name="active'+i+'" '+(time?'checked':'')+'>'+day+'</label><label>Início<input type="time" name="start'+i+'" value="'+clock(setup.startTimes?.[i]??480)+'"></label><label>Horas<input name="hours'+i+'" inputmode="decimal" value="'+timeInput(time)+'" '+(time?'':'disabled')+'></label><input type="range" min="0" max="720" step="15" value="'+time+'" data-availability="'+i+'" aria-label="Disponibilidade de '+day.toLowerCase()+'"></div>';
    }).join('')+'</div><button type="button" data-plan-distribute>Dividir meta entre dias marcados</button></section>'+
    '<section data-plan-stage="2" hidden><div id="plan-preview"></div></section><p id="plan-capacity" class="plan-capacity" role="status"></p><p id="form-error" class="form-error" role="alert"></p>'+
    '<div class="dialog-actions"><button type="button" data-plan-step="-1" hidden>Voltar</button><button type="button" data-close-dialog>Cancelar</button><button type="button" class="primary" data-plan-step="1">Continuar</button><button class="primary" data-plan-apply hidden>Aplicar planejamento</button></div></form>';
}

export function planPreview(plan,groups) {
  const byGroup=new Map(groups.map(group=>[group.id,group]));
  const dates=[...new Set(plan.blocks.map(task=>task.date))];
  const shortage=Math.max(0,plan.goal-plan.total);
  return '<div class="preview-summary"><strong>'+studyTime(plan.total)+' de '+studyTime(plan.goal)+' planejadas</strong><p>'+studyTime(plan.paused)+' de pausas. Compromissos fixos e atividades concluídas foram preservados.</p>'+
    (shortage?'<p class="roadmap-warning">Faltam '+studyTime(shortage)+' para a meta. O plano prioriza o conteúdo de maior relevância que cabe na agenda.</p>':'')+
    (plan.backlog?'<p>'+plan.backlog+' atividades ficaram sem horário e seguem disponíveis em Agenda.</p>':'')+'</div>'+
    (dates.length?'<div class="preview-days">'+dates.map((date,i)=>'<details '+(i===0?'open':'')+'><summary>'+esc(labelDay(date))+' · '+studyTime(sumMinutes(plan.blocks.filter(task=>task.date===date&&isStudy(task))))+'</summary>'+
    plan.blocks.filter(task=>task.date===date).map(task=>'<div class="preview-block"><time>'+clock(task.start)+'</time><span>'+esc(task.title)+'</span><small>'+esc(subjectOf(task,byGroup)||task.kind)+'</small></div>').join('')+'</details>').join('')+'</div>':'<p>Nenhum bloco novo coube nesta semana.</p>');
}
