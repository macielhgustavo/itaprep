import { createEngine } from './intelligence/core/engine.mjs';
import { dueCard } from './intelligence/memory/fsrs.mjs';
import { discipline, disciplineLabel } from './design.mjs';
import { attemptsOf, catalogIndex, levels, metadata, recommend, subjectMetrics } from './learning.mjs';
import { addDays, dateLabel, monday, today } from './study.mjs';
import { mathText } from './math.mjs';
import { empty, esc, icon, pageHeading } from './ui.mjs';

const option = (value,label,selected) => '<option value="'+esc(value)+'"'+(selected?' selected':'')+'>'+esc(label)+'</option>';
const select = (name, label, options) => '<label class="file-label">'+label+'<select name="'+name+'">'+options.join('')+'</select></label>';
export const formatSeconds = seconds => Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');
const percent = (n,d) => d ? Math.round(n/d*100)+'%' : '—';
const dateShort = key => dateLabel(key,{day:'numeric',month:'short'});
const panel = (title,body) => '<section class="panel padded"><h2>'+title+'</h2>'+body+'</section>';
const table = (columns,rows) => '<div class="table-scroll"><table class="data-table"><thead><tr>'+columns.map(label=>'<th scope="col">'+esc(label)+'</th>').join('')+
  '</tr></thead><tbody>'+rows.map(row=>'<tr>'+row.map((value,i)=>i===0?'<th scope="row">'+esc(value)+'</th>':'<td>'+esc(value)+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';

export function choices(question,selected) {
  return question.alternativas.map((choice,index)=>'<label class="option"><input name="choice" type="radio" value="'+index+'" '+(selected===index?'checked ':'')+'required><span class="choice-letter">'+String.fromCharCode(65+index)+'</span><span>'+mathText(choice)+'</span></label>').join('');
}

export function examSummary(exam,questions,index) {
  const bySubject = new Map();
  let correct=0;
  for (const id of exam.ids) {
    const question=questions.get(id);
    if (!question) continue;
    const {subject}=metadata(question,index);
    const stats=bySubject.get(subject) ?? {subject,count:0,correct:0,answered:0};
    const answered=Object.hasOwn(exam.picks,id);
    const right=answered && exam.picks[id]===question.gabarito;
    stats.count++;
    stats.answered+=Number(answered);
    stats.correct+=Number(right);
    correct+=Number(right);
    bySubject.set(subject,stats);
  }
  return {correct,subjects:[...bySubject.values()]};
}

export function examsView(state) {
  const {study,questions,data}=state;
  const index=catalogIndex(data.groups);
  const byId=new Map(questions.map(question=>[question.id,question]));
  const exam=study.activeExam;
  if (exam) {
    const position=Math.min(state.examPosition ?? 0,exam.ids.length-1);
    const question=byId.get(exam.ids[position]);
    const left=Math.max(0,Math.ceil((exam.ends-Date.now())/1000));
    const heading=pageHeading('Simulado em andamento',Object.keys(exam.picks).length+' de '+exam.ids.length+' respondidas');
    const body=question ? '<form id="exam-answer" data-id="'+esc(question.id)+'"><fieldset class="exam-field"><legend>Questão '+(position+1)+' de '+exam.ids.length+'</legend><p>'+mathText(question.enunciado)+'</p>'+choices(question,exam.picks[question.id])+
      '<button class="primary">Salvar resposta</button></fieldset></form>' : '<p>Esta questão não está mais no acervo deste dispositivo.</p>';
    return heading+panel('Tempo restante <time id="exam-timer">'+formatSeconds(left)+'</time>',body)+
      '<div class="actions exam-actions"><button data-exam-step="-1" '+(!position?'disabled':'')+'>Anterior</button><button data-exam-step="1" '+(position===exam.ids.length-1?'disabled':'')+'>Próxima</button><button data-finish-exam>Finalizar simulado</button></div>';
  }
  const recent=study.exams.find(exam=>exam.id===state.examResult);
  const subjects=[...new Set(data.groups.map(group=>group.section))];
  const form='<form id="exam-config"><div class="question-filter-grid">'+
    select('subject','Disciplina',[option('','Todas'),...subjects.map(subject=>option(subject,subject))])+
    select('group','Assunto',[option('','Todos'),...data.groups.map(group=>option(group.id,group.title))])+
    select('level','Dificuldade',[option('','Todas'),...levels.slice(1).map((level,i)=>option(i+1,level))])+
    '<label class="file-label">Questões<input name="count" type="number" min="1" max="50" value="10" required></label><label class="file-label">Duração em minutos<input name="minutes" type="number" min="1" max="180" value="30" required></label></div><button class="primary">Iniciar simulado</button></form>';
  const history=[...study.exams].reverse().map(item=>'<li class="study-row"><div class="row-body"><strong>'+esc(dateShort(item.date))+'</strong><span>'+examSummary(item,byId,index).correct+' / '+item.ids.length+' acertos · '+formatSeconds(item.seconds ?? 0)+'</span></div><button data-exam-result="'+esc(item.id)+'">Ver resultado</button></li>');
  const detail=recent ? panel('Resultado do simulado',
    table(['Disciplina','Respondidas','Acertos','Precisão'],examSummary(recent,byId,index).subjects.map(row=>[row.subject,row.answered+' / '+row.count,row.correct,percent(row.correct,row.count)]))+
    '<details class="result-details"><summary>Conferir gabaritos e resoluções</summary>'+recent.ids.map((id,i)=>{
      const question=byId.get(id);
      if (!question) return '';
      const picked=recent.picks[id];
      return '<div class="result-row"><strong>Questão '+(i+1)+'</strong><p>'+mathText(question.enunciado)+'</p><p>Resposta: '+(picked==null?'em branco':mathText(question.alternativas[picked]))+' · Gabarito: '+mathText(question.alternativas[question.gabarito])+'</p><p>'+mathText(question.explicacao)+'</p></div>';
    }).join('')+'</details>') : '';
  return pageHeading('Simulados','Monte uma prova com questões do acervo e acompanhe seu desempenho.')+detail+
    panel('Novo simulado',form)+panel('Histórico',history.length?'<ul class="study-list">'+history.join('')+'</ul>':'<p class="muted">Seus resultados aparecerão aqui após o primeiro simulado.</p>');
}

export function adaptivePanel(state) {
  const recommendations=recommend(state.data.groups,state.questions,state.study,today());
  const distinct=new Map();
  for (const item of recommendations) {
    if (!distinct.has(item.group.section)) distinct.set(item.group.section,item);
  }
  const recommended=[...distinct.values()];
  return panel('Próximos passos',recommended.length?'<ul class="study-list">'+recommended.map(item=>'<li class="study-row"><div class="row-body"><strong>'+esc(item.action+' · '+item.group.title)+'</strong><span>'+esc(item.reason)+'</span></div>'+
    (item.action==='Retomar teoria' && item.lesson?'<button data-open-lesson="'+esc(item.lesson)+'">Abrir aula</button>':item.action==='Revisar erros'?'<a class="button" href="#revisoes">Revisar</a>':'<button data-practice-group="'+esc(item.group.id)+'">Praticar</button>')+
    '</li>').join('')+'</ul>':'<p class="muted">Importe um acervo de questões para montar uma sessão.</p>');
}

export function reviewCards(state) {
  const questions=new Map(state.questions.map(question=>[question.id,question]));
  const index=catalogIndex(state.data.groups);
  const mastery=new Map(subjectMetrics(state.questions,state.data.groups,state.study).map(row=>[row.group,row.mastery]));
  const priority=([id,card])=>{
    const info=metadata(questions.get(id),index);
    return (1-(mastery.get(info.group)??.5))*5+(card.lapses??0)+info.level*.4;
  };
  const due=Object.entries(state.study.cards).filter(([id,row])=>questions.has(id)&&dueCard(row,Date.now()))
    .sort((a,b)=>a[1].due.localeCompare(b[1].due)||priority(b)-priority(a));
  if (!due.length) return panel('Caderno de revisão','<p class="muted">Erros de questões entram nesta fila. Você também pode adicionar questões manualmente.</p>');
  const [id,card]=due[0];
  const question=questions.get(id);
  const info=metadata(question,index);
  return panel('Caderno de revisão · '+due.length+' para hoje','<div class="review-context">'+disciplineLabel(info.subject)+' <span>'+esc(info.topic)+'</span></div><p>'+mathText(question.enunciado)+'</p><ol class="review-options" type="A">'+question.alternativas.map(answer=>'<li>'+mathText(answer)+'</li>').join('')+
    '</ol><details class="result-details"><summary>Mostrar gabarito e avaliar lembrança</summary><p class="answer">'+mathText(question.alternativas[question.gabarito])+'</p><p>'+mathText(question.explicacao)+'</p><div class="actions">'+
    [['again','Repetir'],['hard','Difícil'],['good','Bom'],['easy','Fácil']].map(([value,label])=>'<button data-card="'+esc(id)+'" data-grade="'+value+'">'+label+'</button>').join('')+
    '</div></details><p class="muted">Vencimento: '+esc(dateShort(card.due))+'</p>');
}

export function analytics(state) {
  const groups=state.data.groups;
  const questions=state.questions;
  const index=catalogIndex(groups);
  const byGroup=new Map(subjectMetrics(questions,groups,state.study).map(row=>[row.group,row]));
  const {graph,assessment}=createEngine({groups,questions,study:state.study,metadataFor:q=>metadata(q,index),now:Date.now()});
  const metrics=graph.nodes.filter(node=>node.kind==='assunto'&&assessment.states.has(node.id)).map(node=>{
    const evidence=assessment.states.get(node.id);
    return {...byGroup.get(node.group),subject:node.subject,topic:node.name,count:evidence.attempts,mastery:evidence.p,confidence:evidence.confidence};
  }).sort((a,b)=>a.mastery-b.mastery);
  const records=attemptsOf(state.study);
  const measured=records.filter(row=>row.seconds!=null);
  const average=measured.length ? formatSeconds(Math.round(measured.reduce((total,row)=>total+row.seconds,0)/measured.length)) : '—';
  const end=today();
  const start=monday(end);
  const recent=Array.from({length:14},(_,i)=>addDays(end,i-13)).map(day=>{
    const rows=records.filter(row=>row.date===day);
    return [dateShort(day),rows.length,percent(rows.filter(row=>row.correct).length,rows.length)];
  });
  const times=new Map();
  for (const task of state.study.tasks.filter(task=>task.doneDate>=start && task.doneDate<=end)) times.set(task.kind,(times.get(task.kind)??0)+task.minutes);
  const total=[...times.values()].reduce((sum,value)=>sum+value,0);
  const goal=state.study.preferences?.weekly;
  const subjects=new Map();
  for (const group of state.data.groups) {
    const item=subjects.get(group.section) ?? {done:0,total:0};
    item.total+=group.items.length;
    item.done+=group.items.filter(lesson=>state.progress[lesson.key]).length;
    subjects.set(group.section,item);
  }
  return '<div class="metric-strip"><div><span>Taxa de acertos geral</span><b>'+percent(records.filter(row=>row.correct).length,records.length)+'</b></div><div><span>Tempo médio por questão</span><b>'+average+'</b></div><div><span>Semana / meta</span><b>'+total+' min'+(goal?' / '+goal+' min':'')+'</b></div></div>'+
    panel('Domínio estimado por assunto',metrics.length?'<div class="mastery-list">'+metrics.map(row=>'<details data-subject="'+discipline(row.subject)[0]+'"><summary><span>'+disciplineLabel(row.subject)+'<strong>'+esc(row.topic)+'</strong></span><progress aria-label="Domínio estimado" value="'+row.mastery+'" max="1"></progress><strong>'+percent(row.mastery,1)+'</strong></summary><p>'+row.count+' tentativas · '+percent(row.confidence,1)+' de confiança · '+(row.averageSeconds==null?'tempo não registrado':formatSeconds(row.averageSeconds)+' de tempo médio')+'</p></details>').join('')+'</div>':'<p class="muted">Resolva questões para estimar o domínio por assunto.</p>')+
    panel('Progresso por disciplina','<div class="mastery-list">'+[...subjects].map(([name,row])=>'<div class="mastery-progress" data-subject="'+discipline(name)[0]+'">'+disciplineLabel(name)+'<progress aria-label="Aulas concluídas" value="'+row.done+'" max="'+row.total+'"></progress><span>'+row.done+' / '+row.total+'</span></div>').join('')+'</div>')+
    panel('Histórico dos últimos 14 dias',table(['Data','Tentativas','Acerto'],recent))+
    panel('Tempo planejado concluído nesta semana',times.size?table(['Atividade','Minutos'],[...times]):'<p class="muted">Marque uma atividade do cronograma como concluída para contabilizar seu tempo planejado.</p>');
}
