import { appendEvent, event as learningEvent } from './intelligence/persistence/events.mjs';
import { agendaHistory, checkPlacement, findOpening, fromClock, isTimed, liveMinute, plannerOptions, restoreAgenda, schedulePlan } from './calendar.mjs';
import { distributeGoal, readStudyTime, studyTime, timeInput, weekRange } from './planner.mjs';
import { planDialog, planPreview } from './planner-view.mjs';
import { normalize } from './model.mjs';
import { validatePreferences } from './learning.mjs';
import { addDays, monday, today, validateTask } from './study.mjs';

const pixelsPerMinute=1.42;

export function attachPlanner({state,view,dialog,render,notify,saveStudy,selectScheduleDay}) {
  let stage=0;
  let proposal=null;
  let drag=null;
  const id=()=>crypto.randomUUID();
  const selection=state.calendarSelection=new Set();
  const save=(change,prefs,type,week)=>saveStudy(study=>{
    const tasks=change(study.tasks,study.preferences);
    const next={...study,tasks,preferences:prefs??study.preferences,agendaHistory:agendaHistory(study)};
    return type?appendEvent(next,learningEvent(id(),type,week,Date.now())):next;
  });
  const safe=fn=>async event=>{
    try { await fn(event); }
    catch(error) { notify(error.message); }
  };

  function read(form) {
    const values=new FormData(form);
    const subjects=[];
    const priorities=[];
    const subjectLevels={};
    for(const [name,subject] of values) {
      if(!/^subject\d+$/.test(name)) continue;
      const suffix=name.slice(7);
      subjects.push(subject);
      if(values.has('priority'+suffix)) priorities.push(subject);
      subjectLevels[subject]=Number(values.get('level'+suffix));
    }
    const minutes=Array.from({length:7},(_,i)=>values.has('active'+i)?readStudyTime(form.elements['hours'+i].value,720):0);
    const base=validatePreferences({goal:values.get('goal'),weekly:readStudyTime(values.get('weeklyHours'),5040),
      ...Object.fromEntries(minutes.map((value,i)=>['minutes'+i,value]))});
    return plannerOptions({subjects,priorities,subjectLevels,known:values.getAll('known'),examDate:values.get('examDate'),customGoal:values.get('customGoal'),
      blockMinutes:Number(values.get('blockMinutes')),startTimes:Array.from({length:7},(_,i)=>fromClock(values.get('start'+i)))},base);
  }

  function showStage(form,next) {
    stage=next;
    form.querySelectorAll('[data-plan-stage]').forEach(el=>{el.hidden=Number(el.dataset.planStage)!==stage;});
    form.querySelectorAll('[data-stage-label]').forEach(el=>{
      if(Number(el.dataset.stageLabel)===stage) el.setAttribute('aria-current','step');
      else el.removeAttribute('aria-current');
    });
    form.querySelector('[data-plan-step="-1"]').hidden=stage===0;
    form.querySelector('[data-plan-step="1"]').hidden=stage===2;
    form.querySelector('[data-plan-apply]').hidden=stage!==2;
    form.querySelector('[data-plan-apply]').disabled=!proposal?.plan.blocks.length && !proposal?.reorganize;
    form.querySelector('#plan-capacity').hidden=stage!==1;
    updateCapacity(form);
  }

  function updateCapacity(form) {
    const label=form.querySelector('#plan-capacity');
    if(!label||stage!==1) return;
    try {
      const prefs=read(form);
      const total=prefs.minutes.reduce((a,b)=>a+b,0);
      label.textContent=studyTime(total)+' disponíveis'+(total<prefs.weekly?' · Faltam '+studyTime(prefs.weekly-total)+' para a meta.':'');
      label.classList.toggle('plan-capacity-warning',total<prefs.weekly);
    } catch(error) { label.textContent=error.message; }
  }

  function open(reorganize=false) {
    proposal=null;
    if(reorganize&&state.study.preferences?.startTimes) {
      const week=monday(state.selected||today());
      return previewReplan(week);
    }
    dialog.innerHTML=planDialog(state);
    showStage(dialog.querySelector('#plan-form'),0);
    dialog.showModal();
  }

  function build(study,preferences,week,reorganize=false,progress=state.progress) {
    const date=today();
    return schedulePlan({study:{...study,preferences},progress,groups:state.data.groups,questions:state.questions,week,date,id,reorganize,now:liveMinute()??0});
  }

  function previewReplan(week) {
    if(week<monday(today())) throw Error('Selecione a semana atual ou uma semana futura.');
    const preferences=state.study.preferences;
    const plan=build(state.study,preferences,week,true);
    proposal={plan,preferences,week,reorganize:true,baseline:JSON.stringify(state.study.tasks)};
    dialog.innerHTML='<form id="plan-form"><header><h2 id="task-title">Reorganizar meu plano</h2><button type="button" class="icon-button ghost" data-close-dialog aria-label="Fechar">'+
      '×</button></header>'+planPreview(plan,state.data.groups)+'<p id="form-error" class="form-error" role="alert"></p><div class="dialog-actions"><button type="button" data-close-dialog>Cancelar</button><button class="primary">Aplicar reorganização</button></div></form>';
    dialog.showModal();
  }

  dialog.addEventListener('input',event=>{
    const form=event.target.closest('#plan-form');
    if(!form?.elements.week) return;
    const field=event.target;
    if(field.matches('[data-known-search]')) {
      const query=normalize(field.value.trim());
      for(const item of form.querySelectorAll('[data-known-item]')) item.hidden=!normalize(item.textContent).includes(query);
      return;
    }
    const slider=field.dataset.availability;
    if(slider!==undefined) {
      form.elements['hours'+slider].value=timeInput(Number(field.value));
      form.elements['hours'+slider].disabled=Number(field.value)===0;
      form.elements['active'+slider].checked=Number(field.value)>0;
    }
    if(/^active\d$/.test(field.name)) {
      const i=field.name.slice(-1);
      form.elements['hours'+i].disabled=!field.checked;
      if(field.checked&&form.elements['hours'+i].value==='0') form.elements['hours'+i].value='2';
    }
    if(/^hours\d$/.test(field.name)) {
      try { form.querySelector('[data-availability="'+field.name.slice(-1)+'"]').value=readStudyTime(field.value,720); } catch {}
    }
    updateCapacity(form);
  });

  dialog.addEventListener('click',event=>{
    const button=event.target.closest('[data-plan-step], [data-plan-distribute]');
    if(!button) return;
    const form=button.form;
    const error=form.querySelector('#form-error');
    error.textContent='';
    try {
      if(button.hasAttribute('data-plan-distribute')) {
        const target=readStudyTime(form.elements.weeklyHours.value,5040);
        const enabled=Array.from({length:7},(_,i)=>form.elements['active'+i].checked);
        if(!enabled.some(Boolean)) throw Error('Marque ao menos um dia de estudo.');
        for(const [i,value] of distributeGoal(target,enabled).entries()) {
          form.elements['hours'+i].value=timeInput(value);
          form.querySelector('[data-availability="'+i+'"]').value=value;
        }
        updateCapacity(form);
        return;
      }
      const next=stage+Number(button.dataset.planStep);
      if(next===1&&stage===0&&state.data.groups.length&&![...new FormData(form).keys()].some(name=>/^subject\d+$/.test(name))) throw Error('Selecione ao menos uma disciplina.');
      if(next===2) {
        const preferences=read(form);
        const week=form.elements.week.value;
        if(!preferences.weekly||!preferences.minutes.some(Boolean)) throw Error('Informe a meta semanal e a disponibilidade.');
        if(!state.questions.length) throw Error('Carregue o acervo de aulas e questões em Meu acervo.');
        const plan=build(state.study,preferences,week);
        proposal={plan,preferences,week,baseline:JSON.stringify(state.study.tasks)};
        form.querySelector('#plan-preview').innerHTML=planPreview(plan,state.data.groups);
      }
      showStage(form,next);
      form.querySelector('[data-plan-stage]:not([hidden])')?.setAttribute('tabindex','-1');
      form.querySelector('[data-plan-stage]:not([hidden])')?.focus();
    } catch(exception) { error.textContent=exception.message; }
  });

  dialog.addEventListener('submit',safe(async event=>{
    if(event.target.id!=='plan-form') return;
    event.preventDefault();
    if(!proposal) return;
    const {plan,preferences,week,baseline,reorganize}=proposal;
    try {
      await save(tasks=>{
        if(JSON.stringify(tasks)!==baseline) throw Error('O cronograma mudou. Abra uma nova prévia antes de aplicar.');
        return plan.tasks;
      },preferences,reorganize?'plan_adjusted':'plan_generated',week);
      dialog.close();
      proposal=null;
      selection.clear();
      selectScheduleDay(plan.blocks[0]?.date??week);
      state.calendarMode='semana';
      state.inspectedBlock=null;
      await render();
      notify('Planejamento salvo · '+studyTime(plan.total)+' planejadas.');
    } catch(error) { event.target.querySelector('#form-error').textContent=error.message; }
  }));

  function place(tasks,task,patch,prefs,protect=true) {
    const next={...task,...patch,...(protect?{generated:false}:{})};
    checkPlacement(next,tasks,prefs);
    return tasks.map(row=>row.id===task.id?next:row);
  }

  async function move(taskId,patch) {
    await save((tasks,prefs)=>{
      const task=tasks.find(row=>row.id===taskId);
      if(!task||task.doneDate) throw Error('Reabra a atividade antes de modificar o horário.');
      return place(tasks,task,patch,prefs);
    });
    await render();
  }

  function quickAction(tasks,prefs,action,ids) {
    if(action==='delete') return tasks.filter(task=>!ids.includes(task.id));
    if(action==='duplicate') {
      const next=[...tasks];
      for(const task of tasks.filter(row=>ids.includes(row.id))) {
        const slot=findOpening(next,prefs,task.date,task.minutes,addDays(task.date,6),(task.start??480)+task.minutes);
        if(!slot) throw Error('Nenhum horário livre para duplicar '+task.title+'.');
        next.push({...task,...slot,id:id(),doneDate:null,actualMinutes:undefined,fixed:false,generated:false});
      }
      return next;
    }
    const task=tasks.find(row=>row.id===ids[0]);
    if(!task) return tasks;
    if(task.doneDate) throw Error('Reabra a atividade antes de reagendar.');
    const tomorrow=action==='tomorrow';
    const first=tomorrow?addDays(today(),1):task.date>today()?task.date:today();
    const slot=findOpening(tasks.filter(row=>row.id!==task.id),prefs,first,task.minutes,tomorrow?first:addDays(first,6),tomorrow?0:Math.max(task.start??0,first===today()?liveMinute()+5:0));
    if(!slot) throw Error(tomorrow?'Não há espaço amanhã. Experimente Próximo horário.':'Não encontrei espaço nos próximos sete dias.');
    return place(tasks,task,slot,prefs);
  }

  view.addEventListener('click',safe(async event=>{
    const button=event.target.closest('button');
    if(!button) return;
    const data=button.dataset;
    if(data.inspect) {
      state.inspectedBlock=data.inspect; await render();
      view.querySelector('.activity-detail button')?.focus({preventScroll:true});
    } else if(button.hasAttribute('data-close-inspector')) {
      const current=state.inspectedBlock;
      state.inspectedBlock=null; await render();
      [...view.querySelectorAll('[data-inspect]')].find(node=>node.dataset.inspect===current)?.focus();
    } else if(data.openDay) {
      selectScheduleDay(data.openDay); state.calendarMode='dia'; await render();
    } else if(button.hasAttribute('data-replan')) open(true);
    else if(data.history) { await saveStudy(study=>restoreAgenda(study,data.history)); selection.clear(); await render(); }
    else if(data.slotAction||data.batch) {
      const action=data.slotAction||data.batch;
      if(action==='clear') { selection.clear(); await render(); return; }
      if(action==='delete'&&!button.dataset.confirm) {
        button.dataset.confirm='true'; button.textContent='Confirmar exclusão'; return;
      }
      const ids=data.slotId?[data.slotId]:[...selection];
      await save((tasks,prefs)=>quickAction(tasks,prefs,action,ids));
      selection.clear();
      if(action==='delete') state.inspectedBlock=null;
      await render();
      notify('Cronograma atualizado.');
    }
  }));

  view.addEventListener('change',safe(async event=>{
    const input=event.target;
    if(input.hasAttribute('data-select-block')) {
      if(input.checked) selection.add(input.dataset.selectBlock);
      else selection.delete(input.dataset.selectBlock);
      await render();
      const next=[...view.querySelectorAll('[data-select-block]')].find(node=>node.dataset.selectBlock===input.dataset.selectBlock);
      next?.focus({preventScroll:true});
    } else if(input.id==='calendar-subject'||input.id==='calendar-kind') {
      state[input.id==='calendar-subject'?'calendarSubject':'calendarKind']=input.value;
      await render(); view.querySelector('#'+input.id)?.focus();
    }
  }));

  view.addEventListener('submit',safe(async event=>{
    const form=event.target;
    if(form.id!=='block-form') return;
    event.preventDefault();
    try {
      const data=Object.fromEntries(new FormData(form));
      const task=state.study.tasks.find(row=>row.id===form.dataset.id);
      const update=validateTask({...data,kind:task.kind});
      await move(task.id,{...update,start:fromClock(data.start)??undefined,fixed:data.fixed==='on'});
      notify('Atividade atualizada.');
    } catch(error) { form.querySelector('#block-error').textContent=error.message; }
  }));

  view.addEventListener('dragstart',event=>{
    const item=event.target.closest('.time-block-open');
    if(!item||item.draggable!==true) return;
    drag={id:item.dataset.inspect,offset:Math.max(0,event.clientY-item.getBoundingClientRect().top)/pixelsPerMinute};
    event.dataTransfer.setData('text/plain',drag.id);
    event.dataTransfer.effectAllowed='move';
    item.closest('.time-block').classList.add('dragging');
  });
  view.addEventListener('dragover',event=>{
    const column=event.target.closest('[data-drop-day]');
    if(!drag||!column) return;
    event.preventDefault(); event.dataTransfer.dropEffect='move';
    view.querySelector('.drop-target')?.classList.remove('drop-target');
    column.classList.add('drop-target');
  });
  view.addEventListener('drop',safe(async event=>{
    const column=event.target.closest('[data-drop-day]');
    if(!column||!drag) return;
    event.preventDefault();
    const {id:taskId,offset}=drag;
    const begin=Number(column.closest('[data-grid-start]').dataset.gridStart);
    const start=Math.max(0,Math.round((begin+(event.clientY-column.getBoundingClientRect().top)/pixelsPerMinute-offset)/5)*5);
    drag=null;
    await move(taskId,{start,date:column.dataset.dropDay});
    notify('Horário atualizado.');
  }));
  view.addEventListener('dragend',()=>{
    drag=null;
    view.querySelectorAll('.dragging,.drop-target').forEach(element=>element.classList.remove('dragging','drop-target'));
  });
  view.addEventListener('pointerdown',event=>{
    const handle=event.target.closest('[data-resize]');
    if(!handle) return;
    event.preventDefault();
    const block=handle.closest('.time-block');
    const original=Number(block.dataset.length);
    const start=event.clientY;
    handle.setPointerCapture(event.pointerId);
    let length=original;
    const onMove=moveEvent=>{
      length=Math.max(5,Math.min(360,original+Math.round((moveEvent.clientY-start)/pixelsPerMinute/5)*5));
      block.style.height=Math.max(7,length*pixelsPerMinute-2)+'px';
    };
    handle.addEventListener('pointermove',onMove);
    const after=async endEvent=>{
      handle.removeEventListener('pointermove',onMove);
      handle.removeEventListener('pointerup',after);
      handle.removeEventListener('pointercancel',after);
      block.style.height=Math.max(7,original*pixelsPerMinute-2)+'px';
      if(endEvent.type==='pointerup'&&length!==original) {
        try { await move(handle.dataset.resize,{minutes:length}); notify('Duração atualizada.'); }
        catch(error) { notify(error.message); }
      }
    };
    handle.addEventListener('pointerup',after);
    handle.addEventListener('pointercancel',after);
  });
  view.addEventListener('keydown',safe(async event=>{
    const button=event.target.closest('[data-resize]');
    if(!button||!['ArrowUp','ArrowDown','Enter',' '].includes(event.key)) return;
    event.preventDefault();
    const task=state.study.tasks.find(row=>row.id===button.dataset.resize);
    if(!task) return;
    if(event.key==='Enter'||event.key===' ') { state.inspectedBlock=task.id; await render(); view.querySelector('#block-form [name="minutes"]')?.focus(); return; }
    await move(task.id,{minutes:Math.min(360,Math.max(5,task.minutes+(event.key==='ArrowDown'?5:-5)))});
    [...view.querySelectorAll('[data-resize]')].find(node=>node.dataset.resize===task.id)?.focus({preventScroll:true});
  }));

  function layout() {
    const grid=view.querySelector('[data-grid-start]');
    if(!grid) return;
    const start=Number(grid.dataset.gridStart);
    grid.style.setProperty('--grid-height',((Number(grid.dataset.gridEnd)-start)*pixelsPerMinute)+'px');
    for(const block of grid.querySelectorAll('[data-block]')) {
      block.style.top=((Number(block.dataset.start)-start)*pixelsPerMinute)+'px';
      block.style.height=Math.max(7,Number(block.dataset.length)*pixelsPerMinute-2)+'px';
    }
    for(const line of grid.querySelectorAll('[data-live]')) line.style.top=((Number(line.dataset.live)-start)*pixelsPerMinute)+'px';
  }

  function daySlot(date, length, tasks, preferences) {
    return findOpening(tasks,preferences,date,length,date)?.start;
  }
  return {open,layout,save,daySlot};
}
