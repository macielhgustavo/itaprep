import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { buildServer } from '../src/server.mjs';
import { achievements, makePlan, weekStart } from '../src/study.mjs';

async function serve(database) {
  const server = buildServer(database);
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const origin = 'http://127.0.0.1:' + server.address().port;
  const request = async (path, method = 'GET', body, headers = {}) => {
    const response = await fetch(origin + '/api/v1' + path, {
      method, headers: { 'Content-Type': 'application/json', ...headers },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    return [response.status, await response.json()];
  };
  const close = () => new Promise(resolve => server.close(resolve));
  return { request, close };
}

test('cronograma usa blocos estáveis de 30 min e semana começa segunda', () => {
  const settings = { start: '2026-11-30', minutes: [60, 30, 0, 30, 0, 0, 0] };
  assert.equal(weekStart('2026-12-03'), settings.start);
  const rows = makePlan(settings, new Set(), '2026-11-30', '2026-12-02');
  assert.equal(rows.length, 3);
  const filtered = makePlan(settings, new Set([rows[2].id]), '2026-12-01', '2026-12-01');
  assert.equal(filtered[0].id, rows[2].id);
  assert.equal(filtered[0].done, true);
});

test('alta precisão requer tamanho mínimo e razão real de 80%', () => {
  const rows = Array.from({ length: 20 }, (_, i) => ({ date: '2026-12-01', correct: i < 16 }));
  const achievement = answers => achievements(answers, '2026-12-01').at(-1).unlocked;
  assert.equal(achievement(rows), true);
  assert.equal(achievement(rows.slice(0, 19)), false);
  assert.equal(achievement([...rows, { date: '2026-12-01', correct: false }]), false);
});

test('filtros, modo prova, progresso, notas e comentários persistem', async t => {
  const directory = await mkdtemp(join(tmpdir(), 'ita-prep-'));
  const database = join(directory, 'study.sqlite');
  const first = await serve(database);
  t.after(async () => { await first.close(); await rm(directory, { recursive: true, force: true }); });
  const { request } = first;
  const [invalidStatus] = await request('/settings', 'PUT', { name: 'x' }, { Origin: 'http://example.invalid' });
  assert.equal(invalidStatus, 403);
  const [status, catalog] = await request('/catalog');
  assert.equal(status, 200);
  assert.equal(catalog.questionCount, 12);
  const [noQuestions] = await request('/attempts', 'POST', { filters: { subject: 'inexistente' } });
  assert.equal(noQuestions, 422);
  const [created, attempt] = await request('/attempts', 'POST', { filters: { subject: 'Matemática' }, mode: 'exam', count: 2 });
  assert.equal(created, 200);
  assert.equal(attempt.questions.length, 2);
  assert.equal(attempt.questions[0].answer, undefined);
  const attemptPath = '/attempts/' + attempt.id;
  const questionId = attempt.questions[0].id;
  const [, answered] = await request(attemptPath + '/answer', 'PUT', { questionId, choice: 1 });
  assert.equal(answered.questions[0].choice, 1);
  assert.equal(answered.questions[0].answer, undefined);
  assert.equal((await request('/stats'))[1].answered, 0);
  const [, finished] = await request(attemptPath + '/finish', 'PUT');
  assert.equal(finished.questions[0].answer, 1);
  assert.equal((await request(attemptPath + '/finish', 'PUT'))[1].finished, finished.finished);
  assert.equal((await request(attemptPath + '/answer', 'PUT', { questionId, choice: 0 }))[0], 409);
  assert.equal((await request('/stats'))[1].accuracy, 100);
  const lesson = catalog.lessons[0].id;
  const body = { kind: 'lesson', id: lesson, done: true };
  assert.equal((await request('/progress', 'PUT', body))[0], 200);
  assert.equal((await request('/progress', 'PUT', body))[0], 200);
  assert.equal((await request('/lessons/'+lesson+'/comments', 'POST', { text: 'Comentário de teste' }))[0], 200);
  assert.equal((await request('/lessons/'+lesson+'/rating', 'PUT', { stars: 4 }))[0], 200);
  const second = await serve(database);
  try {
    assert.deepEqual((await second.request('/progress'))[1].lesson, [lesson]);
    assert.equal((await second.request('/lessons/'+lesson+'/comments'))[1][0].body, 'Comentário de teste');
    assert.equal((await second.request('/lessons/'+lesson+'/rating'))[1].stars, 4);
    assert.equal((await second.request('/stats'))[1].answered, 1);
  } finally { await second.close(); }
});
