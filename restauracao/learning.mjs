import { addDays, validateTask } from './study.mjs';

export const levels = ['', 'Fundamentos', 'Aplicação direta', 'Consolidação', 'Contextualizadas', 'Avançadas', 'Alta complexidade'];

const prerequisites = {
  'Funções': ['Matemática básica'], 'Probabilidade': ['Combinatória'],
  'Cálculo para o ITA': ['Funções'], 'Determinantes': ['Matrizes'],
  'Leis de Newton': ['Cinemática'], 'Trabalho e energia': ['Leis de Newton'],
  'Eletrodinâmica': ['Eletrostática'], 'Hidrodinâmica': ['Hidrostática'],
  'Soluções e misturas': ['Cálculo estequiométrico'],
  'Equilíbrio Químico': ['Cálculo estequiométrico'],
  'Eletroquímica': ['Reações inorgânicas'],
};

export function catalogIndex(groups) {
  return new Map(groups.flatMap(group => group.items.map(lesson => [lesson.key, { group, lesson }])));
}

export function metadata(question, index) {
  const { group, lesson } = index.get(question.aula) ?? {};
  const origin = question.origem || '';
  const isAuthor = /autoral/i.test(origin);
  const provenance=origin.match(/adaptada d[aeo] (.+?)(?: \d| ·|$)/i)?.[1].trim();
  const reference=!isAuthor && provenance && !/próprio banco/i.test(provenance)?provenance.toLocaleUpperCase('pt-BR'):'';
  const adapted = reference==='ITA';
  const foundation = /^(matemática do zero|pré-física|modelos atômicos)$/i.test(group?.title || '');
  return {
    subject: group?.section ?? 'Sem disciplina',
    topic: group?.title ?? 'Sem assunto',
    subtopic: lesson?.title ?? 'Sem subassunto',
    group: group?.id,
    level: question.nivel ?? (adapted ? 5 : foundation ? 1 : question.id.startsWith('treino-ampliado-') ? 3 : 2),
    reference,
    inferred: !question.nivel,
  };
}

export function attemptsOf(study) {
  const history = study.attempts ?? [];
  const seen = new Set(history.map(row => row.question));
  return [
    ...Object.entries(study.answers).filter(([id]) => !seen.has(id)).map(([question, answer]) => ({question, ...answer})),
    ...history,
  ];
}

export function registerAttempt(study, question, choice, date, id, seconds = null, session = null) {
  if (!Number.isInteger(choice) || choice < 0 || choice >= question.alternativas.length) throw Error('Selecione uma alternativa.');
  const correct = choice === question.gabarito;
  const entry = { id, question:question.id, choice, correct, date, seconds: Number.isFinite(seconds) ? Math.min(3600, Math.max(0, Math.round(seconds))) : null, session };
  const cards = { ...study.cards };
  if (!correct) cards[question.id] = { ease:cards[question.id]?.ease ?? 2.5, interval:1, repetitions:0, due:date, lapses:(cards[question.id]?.lapses ?? 0)+1 };
  return { ...study, attempts:[...attemptsOf(study), entry], answers:{...study.answers, [question.id]:entry}, cards };
}

export function rateCard(card, grade, date) {
  if (!['again', 'hard', 'good', 'easy'].includes(grade)) throw Error('Avaliação de revisão inválida.');
  const before = card ?? { ease:2.5, interval:0, repetitions:0, lapses:0 };
  const adjustment = {again:-.2, hard:-.15, good:0, easy:.15}[grade];
  const ease = Math.max(1.3, Math.min(3.2, before.ease + adjustment));
  const repetitions = grade === 'again' ? 0 : before.repetitions + 1;
  const intervals = {
    again:1,
    hard:Math.max(1, Math.ceil(before.interval * 1.2)),
    good:repetitions === 1 ? 1 : repetitions === 2 ? 6 : Math.ceil(before.interval * ease),
    easy:Math.max(3, Math.ceil(before.interval * ease * 1.3)),
  };
  const interval = Math.min(365, intervals[grade]);
  return { ease, repetitions, interval, due:addDays(date,interval), last:date, lapses:before.lapses + Number(grade === 'again') };
}

export function subjectMetrics(questions, groups, study) {
  const index = catalogIndex(groups);
  const byQuestion = new Map(questions.map(question => [question.id, question]));
  const buckets = new Map();
  for (const attempt of attemptsOf(study)) {
    const question = byQuestion.get(attempt.question);
    if (!question) continue;
    const info = metadata(question,index);
    const current = buckets.get(info.group) ?? { ...info, count:0, correct:0, weighted:0, totalWeight:0, measured:0, seconds:0 };
    const weight = 1 + .2*(info.level-1);
    current.count++;
    current.correct += Number(attempt.correct);
    current.weighted += attempt.correct ? weight : 0;
    current.totalWeight += weight;
    if (attempt.seconds != null) { current.seconds += attempt.seconds; current.measured++; }
    buckets.set(info.group,current);
  }
  return [...buckets.values()].map(row => ({
    ...row, accuracy:row.correct/row.count, mastery:(row.weighted+1)/(row.totalWeight+2),
    averageSeconds:row.measured ? Math.round(row.seconds/row.measured) : null,
  }));
}

export function recommend(groups, questions, study, date) {
  const metrics = new Map(subjectMetrics(questions,groups,study).map(metric => [metric.group,metric]));
  const index = catalogIndex(groups);
  const questionsByGroup = new Map();
  for (const question of questions) {
    const group = index.get(question.aula)?.group.id;
    if (!questionsByGroup.has(group)) questionsByGroup.set(group,[]);
    questionsByGroup.get(group).push(question);
  }
  const cardsByGroup = new Map();
  const byQuestion = new Map(questions.map(question=>[question.id,question]));
  for (const [id,card] of Object.entries(study.cards ?? {})) {
    const groupId = index.get(byQuestion.get(id)?.aula)?.group.id;
    if (groupId && card.due <= date) cardsByGroup.set(groupId,(cardsByGroup.get(groupId)??0)+1);
  }
  const seen = new Set(attemptsOf(study).map(row => row.question));
  const goal = study.preferences?.goal ?? 'Fundamentos';
  return groups.filter(group => questionsByGroup.has(group.id)).map(group => {
    const metric = metrics.get(group.id);
    const prerequisite = (prerequisites[group.title] ?? []).map(title=>groups.find(row=>row.title===title))
      .find(row => row && (metrics.get(row.id)?.mastery ?? .5) < .55);
    const due = cardsByGroup.get(group.id) ?? 0;
    let action = 'Diagnóstico';
    let level = goal === 'ITA / IME' ? 3 : 2;
    let reason = 'Amostra inicial para estimar o domínio.';
    if (due) {
      action = 'Revisar erros'; reason = due+' revisão(ões) vencida(s).';
    } else if (metric && metric.count >= 3 && metric.accuracy < .45) {
      action = 'Retomar teoria'; level = 1; reason = 'Menos de 45% de acertos neste assunto.';
    } else if (prerequisite) {
      action = 'Fundamentos'; level = 1; reason = 'Reforce o pré-requisito '+prerequisite.title+'.';
    } else if (metric && metric.count >= 3) {
      const slow = metric.averageSeconds != null && metric.averageSeconds > 150;
      const advance = metric.count >= 5 && metric.mastery >= .7 && !slow;
      action = advance ? 'Avançar' : 'Consolidar'; level = advance ? (goal === 'ITA / IME' ? 6 : 4) : 3;
      reason = slow ? 'Pratique a aplicação com mais fluidez.' : Math.round(metric.accuracy*100)+'% de acertos em '+metric.count+' tentativas.';
    }
    const target = !due && prerequisite ? prerequisite : group;
    const candidate = [...(questionsByGroup.get(target.id) ?? [])].sort((a,b) => Number(seen.has(a.id))-Number(seen.has(b.id)) ||
      Math.abs(metadata(a,index).level-level)-Math.abs(metadata(b,index).level-level))[0];
    const priority = due*100 + (metric ? (1-metric.mastery)*32 : 9) + Number(Boolean(prerequisite));
    return { group:target, sourceGroup:group.id, action, reason, lesson:candidate?.aula ?? target.items[0]?.key, priority };
  }).sort((a,b) => b.priority-a.priority);
}

export function validatePreferences(values) {
  const minutes = Array.from({length:7},(_,i)=>Number(values['minutes'+i] ?? 0));
  const goal = String(values.goal ?? '');
  const weekly = Number(values.weekly ?? 0);
  if (!minutes.every(value=>Number.isInteger(value) && value >= 0 && value <= 360)) throw Error('Use de 0 a 360 minutos para cada dia.');
  if (!['Fundamentos','ENEM','ITA / IME'].includes(goal)) throw Error('Escolha um objetivo acadêmico.');
  if (!Number.isInteger(weekly) || weekly < 0 || weekly > 2520) throw Error('Informe uma meta semanal entre 0 e 2.520 minutos.');
  return { minutes, goal, weekly };
}

export function planWeek(study, recommendations, from, id) {
  const availability = study.preferences?.minutes ?? [];
  const tracks = [...new Set(recommendations.map(row => row.group.section))];
  const choices = tracks.map(subject => recommendations.filter(row => row.group.section === subject));
  const selected = new Set();
  const tasks = study.tasks.filter(task => !task.generated || task.doneDate || task.date < from || task.date > addDays(from,6)).map(task => ({...task}));
  const overdue = tasks.filter(task => !task.doneDate && task.date < from).sort((a,b)=>a.date.localeCompare(b.date));
  let turn = 0;
  for (let i=0; i<7; i++) {
    const date = addDays(from,i);
    const weekday = (new Date(date+'T12:00:00Z').getUTCDay()+6)%7;
    let budget = (availability[weekday] ?? 0) - tasks.filter(row=>row.date === date).reduce((sum,row)=>sum+row.minutes,0);
    for (const task of overdue) {
      if (task.date >= from || task.minutes > budget) continue;
      task.date = date;
      budget -= task.minutes;
    }
    while (budget >= 15 && tracks.length) {
      const inTrack = choices[turn++ % tracks.length];
      const item = inTrack.find(row=>!selected.has(row.group.id)) ?? inTrack[0];
      selected.add(item.group.id);
      const minutes = Math.min(budget,30);
      const kind = item.action === 'Retomar teoria' ? 'Aula' : item.action === 'Revisar erros' ? 'Revisão' : 'Questões';
      tasks.push({...validateTask({title:item.action+' · '+item.group.title,date,minutes,kind}), id:id(), doneDate:null, generated:true, lesson:item.lesson, group:item.group.id});
      budget -= minutes;
    }
  }
  return tasks;
}

export function examQuestions(questions, index, filter, shuffle) {
  const pool = questions.filter(question => {
    const meta = metadata(question,index);
    return (!filter.subject || filter.subject === meta.subject) &&
      (!filter.group || filter.group === meta.group) && (!filter.level || Number(filter.level) === meta.level);
  });
  return shuffle(pool).slice(0,filter.count).map(question=>question.id);
}
