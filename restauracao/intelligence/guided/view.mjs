import { lessons as nativeLessons } from '../curriculum/content.mjs';
import { byTime } from '../../calendar.mjs';
import { disciplineLabel } from '../../design.mjs';
import { choices } from '../../extras.mjs';
import { catalogIndex, metadata, registerAttempt } from '../../learning.mjs';
import { mathText } from '../../math.mjs';
import { today, dateLabel } from '../../study.mjs';
import { esc, pageHeading } from '../../ui.mjs';
import { createEngine } from '../core/engine.mjs';
import { reviewCard, dueCard } from '../memory/fsrs.mjs';
import { appendEvent, event } from '../persistence/events.mjs';
import { activeStep, durations, finishStep, guidedPlan, novelReview, stepKey } from './session.mjs';
import { curatedSkills, trails } from './trails.mjs';

const labels={theory:'Teoria',practice:'Questão',review:'Revisão'};
const button=(name,action,primary=false)=>'<button type="button" '+(primary?'class="primary" ':'')+'data-guide-action="'+action+'">'+name+'</button>';
const shortDate=value=>dateLabel(value,{weekday:'long',day:'numeric',month:'short'});

export function attachGuided({state,view,render,notify,saveStudy,completeLesson,loadVideo}) {
  let budget=25, trail='';
  let busy=false;
  let showing=0;
  let openedAt=0;
  let activeContent='';
  const refresh=()=>render();
  const session=()=>state.study.guidedSession;
  const context=(study,now)=>{
    const groups=state.data.groups, questions=state.questions, index=catalogIndex(groups);
    const engine=createEngine({groups,questions,study,metadataFor:question=>metadata(question,index),now});
    return {study,questions,index,...engine,now,date:today(new Date(now)),progress:state.progress};
  };

  const heading=(subtitle,active=false)=>pageHeading('Estudo guiado',subtitle,active?button('Pausar','pause'):'<a class="button" href="#cronograma">Abrir cronograma</a>');
  function setup(stateSession) {
    const saved=stateSession?.ended&&stateSession.steps.length ? '<p class="guide-recap">'+stateSession.steps.filter(item=>stateSession.results[stepKey(item)]?.outcome==='complete').length+
      ' de '+stateSession.steps.length+' etapas concluídas na última sessão.</p>' : '';
    const sequence=state.study.tasks.filter(row=>row.date===today()&&!row.doneDate&&['Aula','Questões','Revisão'].includes(row.kind)).sort(byTime)[0];
    return heading('Aula, prática e revisão na mesma sessão.')+
      '<section class="guide-setup"><form id="guide-start"><h2>Quanto tempo você tem?</h2>'+
      '<fieldset class="guide-duration"><legend class="sr-only">Duração da sessão</legend>'+
      durations.map(value=>'<label><input type="radio" name="budget" value="'+value+'" '+(budget===value?'checked':'')+'><span>'+value+' min</span></label>').join('')+'</fieldset>'+
      '<label class="file-label">Trilha<select name="trail" aria-label="Trilha"><option value="">Automática · cronograma e progresso</option>'+
      trails.map(row=>'<option value="'+row.id+'" '+(trail===row.id?'selected':'')+'>'+esc(row.name)+'</option>').join('')+'</select></label>'+
      (sequence?'<p class="muted">Próximo bloco no seu cronograma: '+esc(sequence.title)+'.</p>':'')+
      '<button class="primary">Começar meu estudo</button>'+saved+'</form>'+
      '<aside class="guide-trails"><h2>Trilhas revisadas</h2><ul>'+trails.map(row=>'<li>'+disciplineLabel(row.subject)+
        '<button type="button" data-guide-trail="'+row.id+'">'+esc(row.name)+'</button><span>'+row.skills.length+' habilidades</span></li>').join('')+'</ul></aside></section>';
  }

  function recap(plan) {
    const answered=Object.values(plan.results).filter(row=>typeof row.correct==='boolean');
    const done=plan.steps.filter(item=>plan.results[stepKey(item)]?.outcome==='complete').length;
    const queued=[...new Set([...new Map(answered.flatMap(row=>row.followup?[[row.followup.id,row.followup.date]]:[])).values()])].sort();
    return heading('Sessão encerrada.')+'<section class="guide-recap"><h2>O que você fez</h2><p>'+done+' de '+plan.steps.length+' etapas concluídas.</p>'+
      (answered.length?'<p>'+answered.filter(row=>row.correct).length+' de '+answered.length+' respostas corretas.</p>':'')+
      (queued.length?'<p>Questões inéditas para revisão em '+queued.map(value=>esc(shortDate(value))).join(' e ')+'.</p><a class="button" href="#revisoes">Ver revisões</a>':'')+
      '<div class="actions">'+button('Preparar nova sessão','reset',true)+'<a class="button" href="#cronograma">Voltar ao cronograma</a></div></section>';
  }

  function outline(plan,index) {
    return '<aside class="guide-outline" aria-label="Etapas da sessão"><h2>Sua sequência</h2><ol>'+plan.steps.map((step,i)=>{
      const result=plan.results[stepKey(step)];
      const title=step.kind==='theory'?index.get(step.content)?.lesson.title:curatedSkills.find(skill=>skill.id===step.skill)?.name;
      return '<li '+(i===plan.position?'aria-current="step"':'')+'><strong>'+labels[step.kind]+'</strong><span>'+esc(title||step.minutes+' min')+'</span>'+
        (result?'<small>'+(result.outcome==='complete'?'Concluída':'Pulada')+'</small>':i===plan.position?'<small>Agora</small>':'')+'</li>';
    }).join('')+'</ol></aside>';
  }

  function practice(item,question,result) {
    const review=item.kind==='review';
    const answer=typeof result?.choice==='number'?result:null;
    if(!question) return '<p>Esta questão saiu do catálogo local.</p>'+button('Pular etapa','skip');
    const right=question.alternativas[question.gabarito];
    const note=curatedSkills.find(skill=>skill.id===item.skill);
    return '<h2>'+(review?'Resolva de memória':'Resolva a questão')+'</h2><p class="guide-prompt">'+mathText(question.enunciado)+'</p>'+
      (answer?'<div class="answer" role="status"><strong>'+(answer.correct?'Correta':'Incorreta')+' · Gabarito '+String.fromCharCode(65+question.gabarito)+'</strong>'+
        '<p>'+mathText(right)+'</p><p>'+mathText(question.explicacao)+'</p>'+
        (!answer.correct&&note?'<details><summary>Rever o conceito</summary><p>'+mathText(note.concept)+'</p><p>'+mathText(note.example)+'</p></details>':'')+
        (answer.followup?'<p>Uma questão inédita desta habilidade ficou para '+esc(shortDate(answer.followup.date))+'.</p>':'')+'</div>'+
        (review?'<p>Como foi recuperar o conteúdo?</p><div class="actions">'+
          [['again','Repetir'],['hard','Difícil'],['good','Bom'],['easy','Fácil']].map(([action,name])=>button(name,action)).join('')+'</div>':
          '<div class="actions">'+button('Próxima etapa','next',true)+'</div>'):
        '<form id="guide-answer" data-content="'+esc(question.id)+'"><fieldset><legend class="sr-only">Alternativas</legend>'+choices(question)+
        '</fieldset><button class="primary">Corrigir resposta</button></form>'+button('Pular etapa','skip'));
  }

  async function show() {
    const token=++showing, plan=session(), step=activeStep(plan);
    if(!step) {
      activeContent='';
      view.innerHTML=plan?.ended&&plan.reason!=='setup'?recap(plan):setup(plan);
      return;
    }
    const meta=catalogIndex(state.data.groups);
    const answered=plan.results[stepKey(step)];
    if(plan.paused) {
      activeContent='';
      view.innerHTML=heading('Seu progresso está salvo neste dispositivo.')+
        '<section class="guide-recap"><h2>Sessão pausada</h2><p>Etapa '+(plan.position+1)+' de '+plan.steps.length+'</p>'+
        '<div class="actions">'+button('Retomar estudo','resume',true)+button('Encerrar sessão','end')+'</div></section>';
      return;
    }
    const signature=plan.id+':'+plan.position;
    if(activeContent!==signature) {activeContent=signature; openedAt=performance.now();}
    const grouped=meta.get(step.content);
    const question=state.questions.find(item=>item.id===step.content);
    const note=curatedSkills.find(skill=>skill.id===step.skill);
    const native=nativeLessons.find(item=>item.skill===note?.id);
    const topic=grouped?.group.section??(question?metadata(question,meta).subject:'');
    const lesson=grouped?.lesson;
    const body=step.kind!=='theory'?practice(step,question,answered):!lesson?
      '<p>Esta aula saiu do catálogo local.</p>'+button('Pular etapa','skip'):
      '<h2>'+esc(note?.name??lesson.title)+'</h2>'+
      (note?'<p>'+mathText(note.concept)+'</p><div class="guide-example"><h3>Exemplo resolvido</h3><p>'+mathText(note.example)+'</p></div>':'')+
      '<details class="guide-video" '+(!note?'open':'')+'><summary>'+esc(note?'Abrir aula vinculada':'Assistir à aula')+'</summary><div data-guide-player></div></details>'+
      '<div class="actions">'+button('Concluir teoria e avançar','next',true)+button('Pular etapa','skip')+
      (native?'<a class="button" href="#curriculo/aula/'+native.id+'">Aula interativa</a>':'')+'</div>';
    view.innerHTML=heading(esc(plan.reason),true)+'<div class="guide-progress"><span>Etapa '+(plan.position+1)+' de '+plan.steps.length+'</span>'+
      '<progress max="'+plan.steps.length+'" value="'+plan.position+'" aria-label="Progresso da sessão"></progress>'+
      '<span>'+plan.steps.reduce((n,item)=>n+item.minutes,0)+' min estimados</span></div>'+
      '<div class="guide-layout"><article class="guide-content"><p class="guide-eyebrow">'+(topic?disciplineLabel(topic):'')+
      '<span>'+labels[step.kind]+' · '+step.minutes+' min</span></p>'+body+'</article>'+outline(plan,meta)+'</div>';
    const player=view.querySelector('[data-guide-player]');
    if(player&&lesson) {
      const details=player.closest('details');
      let loaded=false;
      const start=async()=>{
        if(loaded||!details.open) return;
        loaded=true;
        try {await loadVideo(lesson,player,()=>showing===token&&state.area==='guiado'&&player.isConnected);}
        catch(error) {player.textContent='Não foi possível abrir o vídeo. '+error.message;}
      };
      details.addEventListener('toggle',start);
      if(details.open) await start();
    }
  }

  function move(study,latest,step,opts,at) {
    const next=finishStep(study,{...latest,updatedAt:at},step,opts);
    return next.guidedSession.ended?appendEvent(next,event('guide:'+latest.id,'study_session_completed','estudo-guiado',at,
      {count:Object.values(next.guidedSession.results).filter(row=>row.outcome==='complete').length},latest.id)):next;
  }

  async function control(action) {
    const snapshot=session(), step=activeStep(snapshot);
    if(action==='reset'&&snapshot?.ended) return saveStudy(study=>({...study,guidedSession:null}));
    if(!step) return;
    const at=Date.now(), date=today(new Date(at));
    const same=study=>study.guidedSession?.id===snapshot.id&&study.guidedSession.position===snapshot.position&&!study.guidedSession.ended;
    if(action==='next'&&step.kind==='theory') {
      const lesson=catalogIndex(state.data.groups).get(step.content)?.lesson;
      if(!lesson) return;
      const update=study=>same(study)?move(study,study.guidedSession,step,{outcome:'complete',date},at):study;
      if(step.task) return completeLesson(lesson,update);
      return saveStudy(update);
    }
    return saveStudy(study=>{
      const current=study.guidedSession;
      if(!same(study)) return study;
      if(action==='pause'||action==='resume') return {...study,guidedSession:{...current,paused:action==='pause',updatedAt:at}};
      if(action==='end') {
        const completed=Object.values(current.results).filter(row=>row.outcome==='complete').length;
        return appendEvent({...study,guidedSession:{...current,ended:true,updatedAt:at}},event('guide:'+current.id,'study_session_completed','estudo-guiado',at,{count:completed},current.id));
      }
      const result=current.results[stepKey(step)]??{};
      if(action==='skip') return move(study,current,step,{outcome:'skip',date,result},at);
      if(action==='next'&&step.kind==='practice'&&typeof result.correct==='boolean') return move(study,current,step,{outcome:'complete',date,result},at);
      if(['again','hard','good','easy'].includes(action)&&step.kind==='review'&&typeof result.correct==='boolean') {
        const card=study.cards[step.content];
        if(!card) return move(study,current,step,{outcome:'skip',date,result},at);
        if(!dueCard(card,at)) return move(study,current,step,{outcome:'complete',date,result},at);
        const next=reviewCard(card,action,at,study.retention);
        const revised=appendEvent({...study,cards:{...study.cards,[step.content]:next}},event('guide-review:'+current.id+':'+current.position,
          'review_completed',step.content,at,{grade:action},current.id));
        return move(revised,current,step,{outcome:'complete',date,result},at);
      }
      return study;
    });
  }

  async function run(fn) {
    if(busy) return;
    busy=true;
    try {await fn(); if(state.area==='guiado') {await refresh(); view.querySelector('.guide-content h2,.guide-recap h2')?.setAttribute('tabindex','-1'); view.querySelector('[tabindex="-1"]')?.focus({preventScroll:true});}}
    catch(error) {notify(error.message);}
    finally {busy=false;}
  }

  view.addEventListener('click',event=>{
    if(state.area!=='guiado') return;
    const target=event.target.closest('button');
    if(target?.dataset.guideAction) run(()=>control(target.dataset.guideAction));
    if(target?.dataset.guideTrail) {
      trail=target.dataset.guideTrail;
      const select=view.querySelector('[name="trail"]');
      if(select) {select.value=trail; select.focus();}
    }
  });

  view.addEventListener('submit',e=>{
    if(state.area!=='guiado'||!['guide-start','guide-answer'].includes(e.target.id)) return;
    e.preventDefault();
    const fields=new FormData(e.target);
    if(e.target.id==='guide-start') {
      budget=Number(fields.get('budget'));
      trail=String(fields.get('trail')??'');
      return run(()=>saveStudy(study=>{
        if(activeStep(study.guidedSession)) return study;
        const plan=guidedPlan({...context(study,Date.now()),budget,trail});
        if(!plan.steps.length) throw Error(plan.reason);
        return {...study,guidedSession:{...plan,v:1,id:crypto.randomUUID(),updatedAt:Date.now(),position:0,paused:false,ended:false,results:{}}};
      }));
    }
    const snapshot=session(), item=activeStep(snapshot);
    if(!item||item.kind==='theory'||e.target.dataset.content!==item.content||!fields.has('choice')) return;
    const choice=Number(fields.get('choice'));
    const at=Date.now(), date=today(new Date(at));
    const seconds=Math.max(0,Math.round((performance.now()-openedAt)/1000));
    run(()=>saveStudy(study=>{
      const latest=study.guidedSession;
      if(latest?.id!==snapshot.id||latest.position!==snapshot.position||latest.results[stepKey(item)]) return study;
      const ctx=context(study,at);
      const question=ctx.questions.find(row=>row.id===item.content);
      if(!question) return study;
      const id='guide-answer:'+latest.id+':'+latest.position;
      const correct=choice===question.gabarito;
      const next=registerAttempt(study,question,choice,date,id,seconds,item.task??latest.id,{at});
      const {study:updated,queued}=item.kind==='practice'?novelReview({...ctx,study:next,question,session:latest,date,correct}):{study:next,queued:null};
      return {...updated,guidedSession:{...latest,updatedAt:at,results:{...latest.results,[stepKey(item)]:{choice,correct,followup:queued}}}};
    }));
  });

  view.addEventListener('change',e=>{
    if(state.area!=='guiado'||!e.target.closest('#guide-start')) return;
    if(e.target.name==='budget') budget=Number(e.target.value);
    if(e.target.name==='trail') trail=e.target.value;
  });
  return {show};
}
