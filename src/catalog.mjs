import { readFileSync } from 'node:fs';

const subjects = ['Matemática', 'Física', 'Química'];

const syllabus = [
  ['aritmetica', 'Aritmética', 'Matemática', 'Matemática básica', 'Divisibilidade', 'Um número é divisível por 3 quando a soma de seus algarismos é divisível por 3. Em 246, a soma é 12, portanto 246 é múltiplo de 3.'],
  ['funcoes', 'Funções afins', 'Matemática', 'Funções', 'Taxa de variação', 'Em f(x) = ax + b, a é a taxa de variação e b é o valor inicial. Se a = 3, cada aumento de uma unidade em x aumenta f(x) em três unidades.'],
  ['cinematica', 'Movimento uniforme', 'Física', 'Cinemática', 'Velocidade constante', 'Para velocidade constante, a posição em função do tempo é s(t) = s₀ + vt. As unidades devem ser coerentes entre si.'],
  ['energia', 'Energia cinética', 'Física', 'Trabalho e energia', 'Energia', 'A energia cinética vale mv²/2. Como a velocidade entra ao quadrado, dobrá-la quadruplica a energia para a mesma massa.'],
  ['solucoes', 'Concentração comum', 'Química', 'Soluções e misturas', 'Concentração', 'A concentração comum é a razão entre a massa do soluto e o volume da solução. Quando se usa grama e litro, a unidade é g/L.'],
  ['gases', 'Gases ideais', 'Química', 'Gases', 'Equação de estado', 'Na relação PV = nRT, a temperatura é absoluta e deve ser expressa em kelvin. Para n e T constantes, pressão e volume são inversamente proporcionais.'],
];

const seedLessons = syllabus.map(([id, title, subject, topic, subtopic, explanation]) => ({
  id, title, subject, topic, subtopic, minutes: 5, description: 'Aula textual de demonstração', explanation,
}));
const seedSummaries = seedLessons.map(({ id, title, subject, topic, explanation }) => ({
  slug: id, lessonId: id, title, subject, topic, text: explanation, minutes: 2,
}));

// Questões originais pequenas, criadas para exercitar os fluxos locais.
const items = [
  ['aritmetica', 'Fácil', 'Qual número é divisível por 3?', ['128', '246', '400', '502'], 1],
  ['aritmetica', 'Média', 'Qual resto resulta da divisão de 50 por 7?', ['0', '1', '2', '3'], 1],
  ['funcoes', 'Fácil', 'Em f(x) = 3x + 2, quanto vale f(4)?', ['5', '12', '14', '18'], 2],
  ['funcoes', 'Média', 'Qual é a raiz de f(x) = 2x − 8?', ['−4', '0', '2', '4'], 3],
  ['cinematica', 'Fácil', 'Um ciclista mantém 6 m/s por 5 s. Qual distância ele percorre?', ['11 m', '20 m', '30 m', '36 m'], 2],
  ['cinematica', 'Difícil', 'Dois móveis estão separados por 90 m e seguem um ao encontro do outro a 4 m/s e 5 m/s. Quando se encontram?', ['9 s', '10 s', '18 s', '22,5 s'], 1],
  ['energia', 'Média', 'Qual é a energia cinética de 2 kg a 3 m/s?', ['3 J', '6 J', '9 J', '18 J'], 2],
  ['energia', 'Difícil', 'Se a massa dobra e a velocidade cai à metade, qual é a energia cinética final em relação à inicial?', ['Um quarto', 'Metade', 'Igual', 'O dobro'], 1],
  ['solucoes', 'Fácil', '20 g de soluto em 2 L de solução correspondem a qual concentração?', ['5 g/L', '10 g/L', '20 g/L', '40 g/L'], 1],
  ['solucoes', 'Média', 'Uma solução de 200 mL a 10 g/L é diluída a 500 mL. Qual a concentração final?', ['2 g/L', '4 g/L', '5 g/L', '25 g/L'], 1],
  ['gases', 'Fácil', 'Qual temperatura é aproximadamente igual a 27 °C?', ['27 K', '100 K', '246 K', '300 K'], 3],
  ['gases', 'Difícil', 'Um gás ideal é comprimido a 1/3 do volume, com quantidade de matéria e temperatura constantes. Qual é a pressão final?', ['A inicial dividida por 3', 'A inicial', 'O dobro da inicial', 'O triplo da inicial'], 3],
];

const seedQuestions = items.map(([lessonId, difficulty, prompt, options, answer], index) => {
  const lesson = seedLessons.find(item => item.id === lessonId);
  return { id: `q-${index + 1}`, lessonId, subject: lesson.subject, topic: lesson.topic, subtopic: lesson.subtopic,
    difficulty, exam: 'Banco demonstrativo', year: 2026, prompt, options, answer, explanation: lesson.explanation };
});

const safeId = /^[a-z0-9][a-z0-9-]{0,63}$/;
const requiredText = value => typeof value === 'string' && value.trim().length > 0;

function uniqueRows(rows, field, check) {
  if (!Array.isArray(rows) || rows.length === 0) throw new Error('Catálogo vazio: ' + field);
  const identifiers = new Set();
  for (const row of rows) {
    if (!row || typeof row[field] !== 'string' || !safeId.test(row[field]) ||
        identifiers.has(row[field]) || !check(row)) {
      throw new Error('Entrada inválida ou duplicada no catálogo: ' + field);
    }
    identifiers.add(row[field]);
  }
  return rows;
}

function mediaPath(value, pattern) {
  return typeof value === 'string' && pattern.test(value);
}

function loadContent() {
  if (!process.env.STUDY_CATALOG) {
    return { lessons: seedLessons, summaries: seedSummaries, questions: seedQuestions, demo: true };
  }
  const data = JSON.parse(readFileSync(process.env.STUDY_CATALOG, 'utf8'));
  const taxonomy = row => subjects.includes(row.subject) && requiredText(row.topic);
  const lessons = uniqueRows(data.lessons, 'id', row => taxonomy(row) &&
    [row.title, row.subtopic, row.explanation].every(requiredText) && Number.isInteger(row.minutes) &&
    row.minutes > 0 && (row.video === undefined || mediaPath(row.video, /^[a-z0-9][a-z0-9-]*\.(mp4|webm)$/)));
  const lessonIds = new Set(lessons.map(lesson => lesson.id));
  const summaries = uniqueRows(data.summaries, 'slug', row => taxonomy(row) &&
    [row.title, row.text].every(requiredText) && Number.isInteger(row.minutes) && row.minutes > 0 &&
    (row.lessonId === undefined || lessonIds.has(row.lessonId)) &&
    (row.pdf === undefined || mediaPath(row.pdf, /^[a-z0-9][a-z0-9-]*\.pdf$/)));
  const questions = uniqueRows(data.questions, 'id', row => taxonomy(row) && lessonIds.has(row.lessonId) &&
    [row.prompt, row.explanation, row.exam, row.subtopic].every(requiredText) &&
    ['Fácil', 'Média', 'Difícil'].includes(row.difficulty) && Number.isInteger(row.year) &&
    Array.isArray(row.options) && row.options.length >= 2 && row.options.length <= 6 &&
    row.options.every(requiredText) && Number.isInteger(row.answer) &&
    row.answer >= 0 && row.answer < row.options.length);
  return { lessons, summaries, questions, demo: false };
}

const { lessons, summaries, questions, demo } = loadContent();
export const catalog = { subjects, lessons, summaries, demo };
export { questions };
