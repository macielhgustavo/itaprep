const dayFormat = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit',
});

export const today = (date = new Date()) => dayFormat.format(date);
export const addDays = (key, days) => {
  const date = new Date(key + 'T12:00:00Z');
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
};
export const dateLabel = (key, options) => new Intl.DateTimeFormat('pt-BR', {
  ...options, timeZone: 'UTC',
}).format(new Date(key + 'T12:00:00Z'));

export function monday(key) {
  const weekday = new Date(key + 'T12:00:00Z').getUTCDay();
  return addDays(key, -((weekday + 6) % 7));
}

export const emptyStudy = () => ({ tasks: [], completed: {}, reviews: {}, answers: {}, attempts: [], cards: {}, favorites: {}, playback: {}, exams: [], activeExam: null, preferences: null, focus: null, drafts: {}, doubts: {}, agendaHistory: null, events: [], memoryItems: {}, retention: .9, engineSession: null, engineGoal: null, guidedSession: null, curriculumCards: {}, lessonNotes: {}, privateCourse: null });

export function validateTask(input) {
  const title = String(input.title || '').trim();
  const date = String(input.date || '');
  const minutes = Number(input.minutes);
  if (!title || title.length > 120) throw Error('Informe um título de até 120 caracteres.');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw Error('Informe uma data válida.');
  try { if (addDays(date, 0) !== date) throw Error(); }
  catch { throw Error('Informe uma data válida.'); }
  if (!Number.isInteger(minutes) || minutes < 5 || minutes > 360) throw Error('Informe uma duração entre 5 e 360 minutos.');
  if (!['Aula','Questões','Leitura','Estudo livre','Revisão','Intervalo','Compromisso'].includes(input.kind)) throw Error('Escolha um tipo de atividade.');
  return { title, date, minutes, kind:input.kind };
}

export function reviewsFor(study, date, lessonNames) {
  const origins = [
    ...Object.entries(study.completed).map(([id, value]) => ({ id:'lesson:'+id, title:lessonNames[id] || value.title, date:value.date, lesson:id })),
    ...study.tasks.filter(task=>task.doneDate&&task.kind!=='Intervalo'&&task.kind!=='Compromisso').map(task=>({ id:'task:'+task.id,title:task.title,date:task.doneDate })),
  ];
  return origins.flatMap(source => [1,7,30].map(delay => {
    const id = source.id+':'+delay;
    const due = addDays(source.date, delay);
    return { ...source, id, delay, due, done:study.reviews[id] || null, overdue:due<date };
  })).sort((a,b)=>a.due.localeCompare(b.due)||a.id.localeCompare(b.id));
}

export function stats(study, date) {
  const week = monday(date);
  const end = addDays(week, 6);
  const keys = Array.from({ length:7 }, (_,i)=>addDays(week,i));
  const tasks = study.tasks.filter(task=>task.date>=week && task.date<=end);
  const taskEvents = study.tasks.filter(task=>task.doneDate&&task.kind!=='Intervalo'&&task.kind!=='Compromisso').map(task=>({date:task.doneDate, minutes:task.minutes}));
  const lessonEvents = Object.values(study.completed).map(lesson=>({date:lesson.date, minutes:0}));
  const reviewEvents = Object.values(study.reviews).map(day=>({date:day,minutes:0}));
  const recorded = new Set((study.attempts ?? []).map(answer=>answer.question));
  const answerEvents = [...(study.attempts ?? []), ...Object.entries(study.answers).filter(([id])=>!recorded.has(id)).map(([,answer])=>answer)];
  const events = [...taskEvents, ...lessonEvents, ...reviewEvents, ...answerEvents];
  const days = keys.map(key=>({ date:key, count:events.filter(item=>item.date===key).length }));
  const weekAnswers = answerEvents.filter(answer=>answer.date>=week && answer.date<=end);
  return { week, end, days, planned:tasks.length, done:tasks.filter(task=>task.doneDate).length,
    minutes: taskEvents.filter(event=>event.date>=week&&event.date<=end).reduce((sum,event)=>sum+event.minutes,0),
    answered: weekAnswers.length, correct:weekAnswers.filter(answer=>answer.correct).length };
}
