import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
const require=createRequire(import.meta.url);
const { PGlite }=process.env.BBF_PGLITE
  ? require(process.env.BBF_PGLITE)
  : require('@electric-sql/pglite');
const database=new PGlite();
const owner='00000000-0000-4000-8000-000000000001';
const other='00000000-0000-4000-8000-000000000002';
try {
  await database.exec(`
    create role anon;
    create role authenticated;
    create schema auth;
    create table auth.users (id uuid primary key);
    create function auth.uid() returns uuid language sql stable
      as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
    grant usage on schema auth to authenticated;
    insert into auth.users values ('${owner}'),('${other}');
  `);
  await database.exec(await readFile(new URL('../db/001_learning_state.sql',import.meta.url),'utf8'));
  await database.exec(await readFile(new URL('../db/002_learning_events.sql',import.meta.url),'utf8'));
  await database.exec('set role anon');
  await assert.rejects(database.query('select * from public.bbf_learning_state'),/permission denied/);
  await assert.rejects(database.query('select * from public.bbf_learning_events'),/permission denied/);
  await database.exec(`set role authenticated; set request.jwt.claim.sub='${owner}';`);
  await database.query('insert into public.bbf_learning_state(payload) values ($1)',[{schema:1}]);
  assert.equal((await database.query('select revision from public.bbf_learning_state')).rows[0].revision,0);
  await assert.rejects(database.query('insert into public.bbf_learning_state(user_id) values ($1)',[other]),/row-level security/);
  await assert.rejects(database.query('update public.bbf_learning_state set revision=3'),/Invalid BBF revision/);
  assert.equal((await database.query('update public.bbf_learning_state set revision=1 where revision=0 returning revision')).rows[0].revision,1);
  assert.equal((await database.query('update public.bbf_learning_state set revision=1 where revision=0 returning revision')).rows.length,0);
  const insertEvent="insert into public.bbf_learning_events(event_id,occurred_at_ms,event_type,content_id) values ('t1',1,'lesson_started','a1') on conflict do nothing returning event_id";
  assert.equal((await database.query(insertEvent)).rows.length,1);
  assert.equal((await database.query(insertEvent)).rows.length,0);
  await assert.rejects(database.query("update public.bbf_learning_events set content_id='a2'"),/permission denied/);
  await assert.rejects(database.query("insert into public.bbf_learning_events(user_id,event_id,occurred_at_ms,event_type,content_id) values ($1,'t2',1,'lesson_started','a1')",[other]),/row-level security/);
  await database.exec(`set request.jwt.claim.sub='${other}'`);
  assert.equal((await database.query('select * from public.bbf_learning_events')).rows.length,0);
  assert.equal((await database.query(insertEvent)).rows.length,1);
  assert.equal((await database.query('select revision from public.bbf_learning_state')).rows.length,0);
  assert.equal((await database.query('update public.bbf_learning_state set revision=2 returning revision')).rows.length,0);
  console.log('PostgreSQL local: sessão anônima, separação entre contas e conflito de revisão verificados.');
} finally {
  await database.close();
}
