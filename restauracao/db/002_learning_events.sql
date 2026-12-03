begin;

create table public.bbf_learning_events (
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  event_id text not null check (char_length(event_id) between 1 and 240),
  version smallint not null default 1 check (version = 1),
  occurred_at_ms bigint not null check (occurred_at_ms between 0 and 8640000000000000),
  event_type text not null check (event_type in (
    'lesson_started','lesson_completed','question_answered','hint_requested','solution_viewed',
    'review_completed','diagnostic_completed','mastery_updated','plan_generated','plan_adjusted','study_session_completed'
  )),
  content_id text not null check (char_length(content_id) between 1 and 240),
  session_id text check (char_length(session_id) between 1 and 240),
  data jsonb not null default '{}' check (
    jsonb_typeof(data) = 'object' and octet_length(data::text) <= 2048
    and data - array['choice','hint','level','count','seconds','correct','assisted','revealed','grade','skill','family'] = '{}'::jsonb
  ),
  primary key (user_id,event_id)
);
create index bbf_events_chronology on public.bbf_learning_events (user_id,occurred_at_ms,event_id);

revoke all on public.bbf_learning_events from public, anon, authenticated;
grant select, insert on public.bbf_learning_events to authenticated;
alter table public.bbf_learning_events enable row level security;
alter table public.bbf_learning_events force row level security;
create policy bbf_event_read_own on public.bbf_learning_events for select to authenticated
  using ((select auth.uid()) = user_id);
create policy bbf_event_insert_own on public.bbf_learning_events for insert to authenticated
  with check ((select auth.uid()) = user_id);

commit;
