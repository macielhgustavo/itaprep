import { catalog, questions } from './catalog.mjs';

const dayMs = 86_400_000;
export const day = (date = new Date()) => new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit',
}).format(date);
export const advance = (iso, count) => new Date(Date.parse(iso) + count * dayMs).toISOString().slice(0, 10);
export function weekStart(iso) {
  return advance(iso, -((new Date(iso).getUTCDay() + 6) % 7));
}

export function studyDefaults() {
  return { name: 'Estudante', surname: '', states: '', exams: [], subject: '', tone: 'serio',
    start: day(), minutes: [120, 120, 120, 120, 120, 0, 0] };
}

export function validateSettings(input, previous) {
  const settings = { ...previous };
  for (const key of ['name', 'surname', 'states', 'subject']) {
    if (typeof input[key] === 'string') settings[key] = input[key].trim().slice(0, 100);
  }
  if (Array.isArray(input.exams)) {
    settings.exams = [...new Set(input.exams.filter(x => typeof x === 'string').map(x => x.trim().slice(0, 60)).filter(Boolean))].slice(0, 5);
  }
  if (['serio', 'irreverente'].includes(input.tone)) settings.tone = input.tone;
  if (Array.isArray(input.minutes) && input.minutes.length === 7 &&
    input.minutes.every(value => Number.isInteger(value) && value >= 0 && value <= 720)) {
    settings.minutes = input.minutes;
  }
  return settings;
}

export function makePlan(settings, completed, from, until) {
  const slots = [];
  if (until < settings.start || !catalog.lessons.length) return slots;
  const elapsedDays = Math.round((Date.parse(until) - Date.parse(settings.start)) / dayMs);
  let sequence = 0;
  for (let offset = 0; offset <= elapsedDays; offset++) {
    const date = advance(settings.start, offset);
    const weekday = (new Date(date).getUTCDay() + 6) % 7;
    const minutes = settings.minutes[weekday];
    for (let slot = 0; slot < Math.floor(minutes / 30); slot++) {
      const lesson = catalog.lessons[sequence % catalog.lessons.length];
      sequence++;
      if (date < from) continue;
      const id = `${date}:${slot}:${lesson.id}`;
      slots.push({ id, date, lessonId: lesson.id, title: lesson.title, subject: lesson.subject,
        topic: lesson.topic, subtopic: lesson.subtopic, minutes: 30, done: completed.has(id) });
    }
  }
  return slots;
}

export function selectQuestions(filters, answers) {
  const recent = new Map(answers.map(item => [item.questionId, item.correct]));
  return questions.filter(question => {
    const history = recent.get(question.id);
    if (filters.history === 'new' && history !== undefined) return false;
    if (filters.history === 'right' && history !== true) return false;
    if (filters.history === 'wrong' && history !== false) return false;
    return ['subject', 'topic', 'subtopic', 'exam', 'difficulty', 'year'].every(key =>
      !filters[key] || String(question[key]) === String(filters[key]));
  });
}

export function metrics(responses) {
  const correct = responses.filter(response => response.correct).length;
  const bySubject = Object.fromEntries(catalog.subjects.map(subject => {
    const rows = responses.filter(response => response.subject === subject);
    return [subject, { answered: rows.length, correct: rows.filter(response => response.correct).length }];
  }));
  const byDay = {};
  for (const response of responses) byDay[response.date] = (byDay[response.date] || 0) + 1;
  return { answered: responses.length, correct, wrong: responses.length - correct,
    accuracy: responses.length ? Math.round(100 * correct / responses.length) : null,
    activeDays: Object.keys(byDay).length, bySubject, byDay };
}

export function achievements(responses, today) {
  const summary = metrics(responses);
  const start = weekStart(today);
  const active = metrics(responses.filter(response => response.date >= start && response.date <= today)).activeDays;
  return [
    ['Primeiro passo', 'Responda uma questão.', summary.answered, 1, summary.answered >= 1],
    ['Ritmo de estudo', 'Responda 10 questões.', summary.answered, 10, summary.answered >= 10],
    ['Cem questões', 'Responda 100 questões.', summary.answered, 100, summary.answered >= 100],
    ['Semana ativa', 'Estude nos sete dias desta semana.', active, 7, active >= 7],
    ['Alta precisão', 'Obtenha 80% de acerto com ao menos 20 respostas.', summary.answered, 20,
      summary.answered >= 20 && summary.correct * 5 >= summary.answered * 4],
  ].map(([title, description, progress, target, unlocked]) => ({ title, description, progress, target, unlocked }));
}
