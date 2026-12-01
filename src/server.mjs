import { createServer } from 'node:http';
import { randomUUID } from 'node:crypto';
import { createReadStream, mkdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { catalog, questions } from './catalog.mjs';
import { advance, achievements, day, makePlan, metrics, selectQuestions, validateSettings, weekStart } from './study.mjs';
import { createStore } from './store.mjs';

const publicRoot = new URL('../public/', import.meta.url);
const learner = 'local';
const questionIndex = new Map(questions.map(question => [question.id, question]));
const staticTypes = { '/app.js': 'text/javascript', '/styles.css': 'text/css' };
const apiRoot = '/api/v1';
const mediaRoot = resolve(process.env.STUDY_MEDIA || 'data/media');

function error(status, message) { return Object.assign(new Error(message), { status }); }

async function input(request) {
  if (!request.headers['content-type']?.startsWith('application/json')) throw error(415, 'Envie JSON.');
  const parts = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > 16384) throw error(413, 'Corpo excede 16 KiB.');
    parts.push(chunk);
  }
  let body;
  try { body = JSON.parse(Buffer.concat(parts).toString('utf8')); }
  catch { throw error(400, 'JSON inválido.'); }
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw error(400, 'Envie um objeto JSON.');
  return body;
}

function assertSameOrigin(request) {
  const host = request.headers.host;
  if (!/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host || '')) throw error(403, 'Servidor local.');
  if (request.headers.origin && request.headers.origin !== 'http://' + host) throw error(403, 'Origem inválida.');
}

function streamMedia(request, response, filename) {
  const path = resolve(mediaRoot, filename);
  let bytes;
  try {
    const stat = statSync(path);
    if (!stat.isFile()) throw error(404, 'Mídia indisponível.');
    bytes = stat.size;
  } catch { throw error(404, 'Mídia indisponível.'); }
  const type = filename.endsWith('.mp4') ? 'video/mp4' : filename.endsWith('.webm') ? 'video/webm' : 'application/pdf';
  response.setHeader('Content-Type', type);
  response.setHeader('Accept-Ranges', 'bytes');
  let range;
  if (request.headers.range) {
    const parts = /^bytes=(\d+)-(\d*)$/.exec(request.headers.range);
    const first = Number(parts?.[1]);
    const last = parts?.[2] ? Math.min(Number(parts[2]), bytes - 1) : bytes - 1;
    if (!parts || first >= bytes || first > last) {
      response.writeHead(416, { 'Content-Range': 'bytes */' + bytes });
      response.end();
      return;
    }
    range = { start: first, end: last };
    response.setHeader('Content-Range', `bytes ${first}-${last}/${bytes}`);
    response.statusCode = 206;
  }
  response.setHeader('Content-Length', range ? range.end - range.start + 1 : bytes);
  createReadStream(path, range).on('error', exception => response.destroy(exception)).pipe(response);
}

export function buildServer(databasePath) {
  const store = createStore(databasePath);
  const { db } = store;
  const getAttempt = db.prepare('SELECT * FROM attempts WHERE id = ? AND learner = ?');
  const getAnswers = db.prepare('SELECT question, choice, correct FROM answers WHERE attempt = ?');
  const findAttempt = id => {
    const row = getAttempt.get(id, learner);
    if (!row) throw error(404, 'Tentativa inexistente.');
    return row;
  };
  const attemptView = row => {
    const answers = new Map(getAnswers.all(row.id).map(answer => [answer.question, answer]));
    return { id: row.id, title: row.title, mode: row.mode, created: row.created, finished: row.finished,
      questions: JSON.parse(row.questions).map(id => {
        const item = questionIndex.get(id);
        if (!item) throw error(409, 'Esta tentativa pertence a outro catálogo.');
        const { answer, explanation, ...question } = item;
        const submitted = answers.get(id);
        const reveal = Boolean(row.finished || (submitted && row.mode !== 'exam'));
        return { ...question, choice: submitted?.choice ?? null, ...(reveal ? { answer, explanation } : {}) };
      }) };
  };

  async function api(request, url) {
    const path = url.pathname.slice(apiRoot.length);
    const method = request.method;
    const today = day();
    const settings = store.settings(learner);
    const progress = store.progress(learner);
    const history = store.history(learner).map(row => ({ ...row, subject: questionIndex.get(row.questionId)?.subject }));
    const completed = new Set(progress.activity);

    if (method === 'GET' && path === '/catalog') {
      return { ...catalog, questionCount: questions.length, questionFilters: questions.map(
        ({ subject, topic, subtopic, exam, year, difficulty }) => ({ subject, topic, subtopic, exam, year, difficulty })) };
    }
    if (method === 'GET' && path === '/settings') return settings;
    if (method === 'PUT' && path === '/settings') {
      const updated = validateSettings(await input(request), settings);
      store.updateSettings(learner, updated);
      return updated;
    }
    if (method === 'GET' && path === '/progress') return progress;
    if (method === 'GET' && path === '/plan') {
      const days = Number(url.searchParams.get('days')) || 7;
      if (![7, 14, 30].includes(days)) throw error(400, 'Escolha 7, 14 ou 30 dias.');
      return { today, slots: makePlan(settings, completed, advance(today, -7), advance(today, days - 1)) };
    }
    if (method === 'PUT' && path === '/progress') {
      const { kind, id, done } = await input(request);
      const validTarget = kind === 'lesson' ? catalog.lessons.some(item => item.id === id)
        : kind === 'activity' && makePlan(settings, completed, advance(today, -7), advance(today, 29)).some(item => item.id === id);
      if (!validTarget || typeof done !== 'boolean') throw error(400, 'Progresso inválido.');
      if (done) db.prepare('INSERT OR IGNORE INTO progress VALUES (?, ?, ?)').run(learner, kind, id);
      else db.prepare('DELETE FROM progress WHERE learner = ? AND kind = ? AND target = ?').run(learner, kind, id);
      return { kind, id, done };
    }
    if (method === 'GET' && path === '/stats') {
      const period = url.searchParams.get('period');
      const from = ({ '7': advance(today, -6), '30': advance(today, -29), '90': advance(today, -89),
        year: today.slice(0, 4) + '-01-01' })[period] || '';
      const start = weekStart(today);
      const end = advance(start, 6);
      const weekly = makePlan(settings, completed, start, end);
      return { ...metrics(history.filter(response => response.date >= from)), today,
        achievements: achievements(history, today),
        week: { start, end, planned: weekly.length, done: weekly.filter(row => row.done).length,
          late: weekly.filter(row => !row.done && row.date < today).length,
          practice: metrics(history.filter(row => row.date >= start && row.date <= end)) } };
    }
    const lessonAction = /^\/lessons\/([a-z-]+)\/(comments|rating)$/.exec(path);
    if (lessonAction) {
      const [, lesson, action] = lessonAction;
      if (!catalog.lessons.some(item => item.id === lesson)) throw error(404, 'Aula inexistente.');
      if (action === 'comments' && method === 'GET') {
        return db.prepare('SELECT id, body, date FROM comments WHERE lesson = ? AND learner = ? ORDER BY id DESC').all(lesson, learner);
      }
      if (action === 'comments' && method === 'POST') {
        const { text } = await input(request);
        if (typeof text !== 'string' || !text.trim() || text.length > 1000) throw error(400, 'Escreva até 1.000 caracteres.');
        db.prepare('INSERT INTO comments (learner, lesson, body, date) VALUES (?, ?, ?, ?)').run(learner, lesson, text.trim(), today);
        return { saved: true };
      }
      if (action === 'rating' && method === 'GET') {
        return { stars: db.prepare('SELECT stars FROM ratings WHERE lesson = ? AND learner = ?').get(lesson, learner)?.stars ?? null };
      }
      if (action === 'rating' && method === 'PUT') {
        const { stars } = await input(request);
        if (!Number.isInteger(stars) || stars < 1 || stars > 5) throw error(400, 'Selecione de 1 a 5 estrelas.');
        db.prepare('INSERT INTO ratings VALUES (?, ?, ?) ON CONFLICT(learner,lesson) DO UPDATE SET stars = excluded.stars').run(learner, lesson, stars);
        return { stars };
      }
    }
    if (path === '/attempts' && method === 'GET') {
      return db.prepare('SELECT id, title, mode, created, finished FROM attempts WHERE learner = ? ORDER BY created DESC').all(learner);
    }
    if (path === '/attempts' && method === 'POST') {
      const { filters = {}, count = 20, mode = 'practice', title = 'Banco de questões' } = await input(request);
      if (!filters || typeof filters !== 'object' || !Number.isInteger(count) || count < 1 || count > 100 ||
          !['practice', 'custom', 'exam'].includes(mode) || typeof title !== 'string') throw error(400, 'Sessão inválida.');
      const selected = selectQuestions(filters, history).slice(0, count).map(q => q.id);
      if (!selected.length) throw error(422, 'Nenhuma questão atende aos filtros.');
      const id = randomUUID();
      db.prepare('INSERT INTO attempts VALUES (?, ?, ?, ?, ?, ?, NULL)').run(id, learner, title.trim().slice(0, 100) || 'Sessão', mode, JSON.stringify(selected), new Date().toISOString());
      return attemptView(findAttempt(id));
    }
    const attemptAction = /^\/attempts\/([a-z\d-]+)(?:\/(answer|finish))?$/.exec(path);
    if (attemptAction) {
      const [, id, action] = attemptAction;
      if (method === 'GET' && !action) return attemptView(findAttempt(id));
      if (method === 'PUT' && action === 'answer') {
        const { questionId, choice } = await input(request);
        const attempt = findAttempt(id);
        if (attempt.finished) throw error(409, 'Tentativa finalizada.');
        const question = questionIndex.get(questionId);
        if (!question || !JSON.parse(attempt.questions).includes(questionId) ||
            !Number.isInteger(choice) || choice < 0 || choice >= question.options.length) throw error(400, 'Resposta inválida.');
        const insert = attempt.mode === 'exam'
          ? ' ON CONFLICT(attempt,question) DO UPDATE SET choice = excluded.choice, correct = excluded.correct, date = excluded.date'
          : ' ON CONFLICT(attempt,question) DO NOTHING';
        db.prepare('INSERT INTO answers VALUES (?, ?, ?, ?, ?)' + insert).run(id, questionId, choice, Number(choice === question.answer), today);
        return attemptView(findAttempt(id));
      }
      if (method === 'PUT' && action === 'finish') {
        const attempt = findAttempt(id);
        if (!attempt.finished) db.prepare('UPDATE attempts SET finished = ? WHERE id = ?').run(new Date().toISOString(), id);
        return attemptView(findAttempt(id));
      }
    }
    throw error(404, 'Rota da API inexistente.');
  }

  const server = createServer(async (request, response) => {
    response.setHeader('X-Content-Type-Options', 'nosniff');
    response.setHeader('Referrer-Policy', 'no-referrer');
    response.setHeader('Content-Security-Policy', "default-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'");
    try {
      assertSameOrigin(request);
      const url = new URL(request.url, 'http://localhost');
      if (url.pathname.startsWith(apiRoot + '/')) {
        response.setHeader('Cache-Control', 'no-store');
        const result = await api(request, url);
        response.setHeader('Content-Type', 'application/json; charset=utf-8');
        response.end(JSON.stringify(result));
        return;
      }
      if (request.method !== 'GET') throw error(405, 'Método inválido.');
      const media = /^\/media\/([a-z0-9][a-z0-9-]*\.(?:mp4|webm|pdf))$/.exec(url.pathname);
      if (media) {
        const file = media[1];
        if (!catalog.lessons.some(row => row.video === file) && !catalog.summaries.some(row => row.pdf === file)) {
          throw error(404, 'Mídia indisponível.');
        }
        return streamMedia(request, response, file);
      }
      const assetType = staticTypes[url.pathname];
      response.setHeader('Content-Type', (assetType || 'text/html') + '; charset=utf-8');
      response.end(readFileSync(new URL(assetType ? url.pathname.slice(1) : 'index.html', publicRoot)));
    } catch (exception) {
      const status = exception.status || 500;
      if (status === 500) console.error(exception);
      response.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
      response.end(JSON.stringify({ error: status === 500 ? 'Erro interno. Consulte o terminal.' : exception.message }));
    }
  });
  server.once('close', () => db.close());
  return server;
}

if (fileURLToPath(import.meta.url) === resolve(process.argv[1] || '')) {
  const dbPath = resolve(process.env.STUDY_DB || 'data/study.sqlite');
  mkdirSync(dirname(dbPath), { recursive: true });
  const port = Number(process.env.PORT || 4317);
  buildServer(dbPath).listen(port, '127.0.0.1', () => console.log('http://127.0.0.1:' + port));
}
