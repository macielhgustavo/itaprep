import { DatabaseSync } from 'node:sqlite';
import { studyDefaults } from './study.mjs';

export function createStore(path) {
  const db = new DatabaseSync(path);
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS learners (
      id TEXT PRIMARY KEY, settings TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS progress (
      learner TEXT NOT NULL REFERENCES learners(id),
      kind TEXT NOT NULL CHECK (kind IN ('activity', 'lesson')),
      target TEXT NOT NULL, PRIMARY KEY (learner, kind, target)
    );
    CREATE TABLE IF NOT EXISTS attempts (
      id TEXT PRIMARY KEY, learner TEXT NOT NULL REFERENCES learners(id),
      title TEXT NOT NULL, mode TEXT NOT NULL, questions TEXT NOT NULL,
      created TEXT NOT NULL, finished TEXT
    );
    CREATE TABLE IF NOT EXISTS answers (
      attempt TEXT NOT NULL REFERENCES attempts(id), question TEXT NOT NULL,
      choice INTEGER NOT NULL, correct INTEGER NOT NULL, date TEXT NOT NULL,
      PRIMARY KEY (attempt, question)
    );
    CREATE TABLE IF NOT EXISTS ratings (
      learner TEXT NOT NULL REFERENCES learners(id), lesson TEXT NOT NULL,
      stars INTEGER NOT NULL CHECK (stars BETWEEN 1 AND 5), PRIMARY KEY (learner, lesson)
    );
    CREATE TABLE IF NOT EXISTS comments (
      id INTEGER PRIMARY KEY, learner TEXT NOT NULL REFERENCES learners(id),
      lesson TEXT NOT NULL, body TEXT NOT NULL, date TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS attempts_learner ON attempts(learner, created);
  `);
  const getSettings = db.prepare('SELECT settings FROM learners WHERE id = ?');
  const seed = db.prepare('INSERT OR IGNORE INTO learners VALUES (?, ?)');
  const counts = db.prepare("SELECT kind,target FROM progress WHERE learner = ?");
  const history = db.prepare(`SELECT a.question AS questionId, a.correct, a.date
    FROM answers a JOIN attempts t ON a.attempt = t.id WHERE t.learner = ? AND t.finished IS NOT NULL
    ORDER BY a.rowid ASC`);
  return {
    db,
    settings(id) {
      seed.run(id, JSON.stringify(studyDefaults()));
      return JSON.parse(getSettings.get(id).settings);
    },
    updateSettings(id, value) {
      db.prepare('UPDATE learners SET settings = ? WHERE id = ?').run(JSON.stringify(value), id);
    },
    progress(id) {
      const rows = counts.all(id);
      return { activity: rows.filter(row => row.kind === 'activity').map(row => row.target),
        lesson: rows.filter(row => row.kind === 'lesson').map(row => row.target) };
    },
    history(id) { return history.all(id).map(row => ({ ...row, correct: Boolean(row.correct) })); },
  };
}
