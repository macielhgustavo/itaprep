import { dayNames, studyTime, timeInput, weekRange } from './planner.mjs';
import { addDays, dateLabel, monday, today } from './study.mjs';
import { empty, esc, icon, pageHeading } from './ui.mjs';

const shortDate=key=>dateLabel(key,{day:'numeric',month:'short'}).replace('.','');
const endOf=week=>addDays(week,6);
const capitalize=value=>value[0].toLocaleUpperCase('pt-BR')+value.slice(1);
const heldMinutes=rows=>rows.reduce((sum,row)=>sum+row.minutes,0);

export function taskAction(task) {
  if (task.kind==='Aula' && task.lesson) return '<button data-open-lesson="'+esc(task.lesson)+'">Abrir aula '+icon('arrow')+'</button>';
  if (task.questionIds?.length) return '<a class="button" href="#questoes/plano/'+encodeURIComponent(task.id)+'">'+
    (task.kind==='Revisão'?'Revisar ':'Resolver ')+task.questionIds.length+' '+(task.questionIds.length===1?'questão':'questões')+' '+icon('arrow')+'</a>';
  if (task.kind==='Questões' && task.group) return '<button data-practice-group="'+esc(task.group)+'">Praticar</button>';
  if (task.kind==='Revisão') return '<a href="#revisoes" class="button">Revisar</a>';
  return '';
}

const subjectColor={'Matemática':'math','Física':'physics','Química':'chemistry'};

function agendaRow(task, group) {
  const subtitle=[group?.section,task.kind,studyTime(task.minutes)].filter(Boolean).join(' · ');
  const tone=subjectColor[group?.section]??'general';
  const groupLabel=task.kind==='Aula' && group?.title && task.title!==group.title?'<p>'+esc(group.title)+'</p>':'';
  return '<li class="agenda-task agenda-'+tone+'"><button class="toggle" data-task-done="'+esc(task.id)+'" aria-pressed="'+Boolean(task.doneDate)+'" aria-label="'+(task.doneDate?'Reabrir ':'Concluir ')+esc(task.title)+'">'+icon('check')+'</button>'+
    '<div class="agenda-task-copy"><span>'+esc(subtitle)+'</span><strong>'+esc(task.title)+'</strong>'+groupLabel+'</div>'+
    '<div class="agenda-task-actions">'+taskAction(task)+'<button class="icon-button ghost" data-task-edit="'+esc(task.id)+'" aria-label="Editar '+esc(task.title)+'">'+icon('edit')+'</button></div></li>';
}

export function schedule(state) {
  const date=today();
  const selected=state.selected||date;
  const start=monday(selected);
  const dates=weekRange(start);
  const groups=new Map(state.data.groups.map(group=>[group.id,group]));
  const byDay=new Map();
  for (const task of state.study.tasks) {
    if (!byDay.has(task.date)) byDay.set(task.date,[]);
    byDay.get(task.date).push(task);
  }
  const weekTasks=dates.flatMap(day=>byDay.get(day)??[]);
  const target=state.study.preferences?.weekly || state.study.preferences?.minutes?.reduce((sum,minute)=>sum+minute,0) || 0;
  const planned=heldMinutes(weekTasks);
  const done=heldMinutes(weekTasks.filter(row=>row.doneDate));
  const tasks=byDay.get(selected)??[];
  const mode=state.calendarMode || 'semana';
  const month=new Date(selected.slice(0,7)+'-01T12:00:00Z');
  const first=month.toISOString().slice(0,10);
  month.setUTCMonth(month.getUTCMonth()+1);
  const monthLength=new Date(+month-86400000).getUTCDate();
  const leading=(new Date(first+'T12:00:00Z').getUTCDay()+6)%7;
  const visible=mode==='mes'?Array.from({length:monthLength},(_,i)=>addDays(first,i)):dates;
  const shift=mode==='mes'?32:mode==='dia'?1:7;
  const cta=state.study.preferences?.weekly?'Ajustar plano':'Montar meu plano';
  const planButton='<button class="primary" data-generate-plan>'+icon('calendar')+' '+cta+'</button>';
  const add='<button data-new-task="'+selected+'">'+icon('plus')+' Adicionar atividade</button>';
  const title=mode==='mes'?capitalize(dateLabel(selected,{month:'long',year:'numeric'})):
    mode==='dia'?capitalize(dateLabel(selected,{weekday:'long',day:'numeric',month:'long'})):
      capitalize(shortDate(start))+' a '+shortDate(endOf(start));
  const cover=target ? (planned<target?studyTime(target-planned)+' para planejar':planned>target?studyTime(planned-target)+' acima da meta':'Meta planejada') : 'Defina uma meta em Montar meu plano';
  const scope=weekTasks.length ? 'Plano da semana' : 'Sua próxima semana de estudos';
  return pageHeading('Cronograma','Organize a semana e abra cada aula ou lista pelo seu plano.', '<div class="actions agenda-page-actions">'+add+planButton+'</div>')+
    '<div class="agenda-layout"><section class="agenda-summary" aria-label="Resumo da semana"><div><h2>'+scope+'</h2><p>'+esc(cover)+'</p></div>'+
      '<dl><div><dt>Meta semanal</dt><dd>'+(target?studyTime(target):'—')+'</dd></div><div><dt>Planejadas</dt><dd>'+studyTime(planned)+'</dd></div><div><dt>Concluídas</dt><dd>'+studyTime(done)+'</dd></div></dl>'+
      (target?'<progress value="'+Math.min(done,target)+'" max="'+target+'" aria-label="Tempo concluído da meta semanal"></progress>':'')+'</section>'+
    '<section class="panel agenda-calendar" aria-label="Calendário"><div class="agenda-calendar-head"><div><h2>'+esc(title)+'</h2>'+
      '<div class="agenda-views" aria-label="Formato do calendário">'+[['dia','Dia'],['semana','Semana'],['mes','Mês']].map(([key,label])=>'<button data-calendar-mode="'+key+'" aria-pressed="'+(mode===key)+'">'+label+'</button>').join('')+'</div></div>'+
      '<div class="actions agenda-navigation"><button class="icon-button" data-week="'+(-shift)+'" aria-label="Período anterior">'+icon('left')+'</button><button data-week="0">Hoje</button><button class="icon-button" data-week="'+shift+'" aria-label="Próximo período">'+icon('right')+'</button></div></div>'+
      (mode==='dia'?'':'<div class="agenda-day-grid agenda-'+mode+'">'+(mode==='mes'?'<span aria-hidden="true"></span>'.repeat(leading):'')+visible.map(day=>{
        const rows=byDay.get(day)??[];
        const amount=heldMinutes(rows);
        const isToday=day===date;
        const active=day===selected;
        return '<button data-day="'+day+'" aria-pressed="'+active+'"'+(isToday?' aria-current="date"':'')+' aria-label="'+esc(dateLabel(day,{weekday:'long',day:'numeric',month:'long'})+', '+(amount?studyTime(amount):'sem atividades'))+'"><span>'+esc(dateLabel(day,{weekday:'short'}).replace('.',''))+'</span><b>'+Number(day.slice(-2))+'</b><small>'+(amount?studyTime(amount):'—')+'</small></button>';
      }).join('')+'</div>')+'</section>'+
    '<section class="panel agenda-details" aria-label="Atividades do dia"><div class="agenda-details-head"><div><h2>'+esc(capitalize(dateLabel(selected,{weekday:'long',day:'numeric',month:'long'})))+'</h2><p>'+
      (tasks.length?studyTime(heldMinutes(tasks))+' planejadas · '+tasks.filter(task=>task.doneDate).length+' de '+tasks.length+' concluídas':'Nenhuma atividade agendada')+'</p></div>'+
      '<button data-new-task="'+selected+'" class="compact">'+icon('plus')+' Adicionar ao dia</button></div>'+
      (tasks.length?'<ol class="agenda-tasks">'+tasks.map(task=>agendaRow(task,groups.get(task.group))).join('')+'</ol>':
        empty('calendar','Dia livre',weekTasks.length?'Selecione outro dia ou adicione uma atividade.':'Monte um plano com aulas e questões do acervo.',weekTasks.length?'':planButton))+
    '</section></div>';
}

export function planDialog(state) {
  const date=today();
  const first=monday(date);
  const following=addDays(first,7);
  const viewed=state.selected ? monday(state.selected) : first;
  const setup=state.study.preferences??{goal:'Fundamentos',weekly:1200,minutes:[240,240,240,240,240,0,0]};
  const target=setup.weekly || setup.minutes.reduce((sum,value)=>sum+value,0) || 1200;
  const weeks=[first,following];
  if (viewed>following) weeks.push(viewed);
  const selected=viewed>first ? viewed :
    date===first || state.study.tasks.some(row=>row.date>=first&&row.date<=endOf(first)) ? first : following;
  return '<form id="plan-form"><header><div><h2 id="task-title">Montar plano semanal</h2><p>Defina a meta, escolha os dias e veja o que estudar em cada bloco.</p></div><button class="icon-button ghost" type="button" data-close-dialog aria-label="Fechar">×</button></header>'+
    '<div class="plan-settings-top"><label class="file-label">Horas por semana<input id="plan-hours" name="weeklyHours" inputmode="decimal" required value="'+timeInput(target)+'" aria-describedby="plan-time-help" autofocus></label>'+
    '<label class="file-label">Objetivo<select name="goal">'+['Fundamentos','ENEM','ITA / IME'].map(goal=>'<option'+(goal===setup.goal?' selected':'')+'>'+goal+'</option>').join('')+'</select></label>'+
    '<label class="file-label">Semana do plano<select name="week">'+weeks.map(week=>'<option value="'+week+'"'+(week===selected?' selected':'')+'>'+
      esc((week===first?'Esta semana · ':week===following?'Próxima semana · ':'')+shortDate(week)+' a '+shortDate(endOf(week)))+'</option>').join('')+'</select></label></div>'+
    '<fieldset class="study-days"><legend>Disponibilidade por dia</legend><p id="plan-time-help">Use 3,5 ou 3:30 para indicar 3 h 30 min.</p><div class="study-days-grid">'+dayNames.map((day,i)=>{
      const time=setup.minutes[i]??0;
      return '<div class="study-day-input"><label><input type="checkbox" name="active'+i+'"'+(time?' checked':'')+'>'+day+'</label><label class="sr-only" for="hours-'+i+'">Horas de '+day.toLocaleLowerCase('pt-BR')+'</label><input id="hours-'+i+'" name="hours'+i+'" inputmode="decimal" value="'+timeInput(time)+'"'+(time?'':' disabled')+'></div>';
    }).join('')+'</div>'+
    '<div class="actions plan-distribute"><button type="button" data-plan-distribute>Dividir meta entre dias marcados</button></div></fieldset>'+
    (state.study.tasks.some(task=>task.date<first&&!task.doneDate)?'<label class="plan-carry"><input type="checkbox" name="moveOverdue"> Encaixar atrasos de semanas anteriores</label>':'')+
    '<p id="plan-capacity" class="plan-capacity" role="status"></p><p class="plan-edit-note">Ao gerar de novo, as atividades manuais, editadas e concluídas ficam no cronograma.</p>'+
    '<p id="form-error" class="form-error" role="alert"></p><div class="dialog-actions"><button type="button" data-close-dialog>Cancelar</button><button class="primary">Gerar plano</button></div></form>';
}
