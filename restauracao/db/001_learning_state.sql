begin;

create table if not exists public.bbf_learning_state (
  user_id uuid primary key references auth.users(id) on delete cascade default auth.uid(),
  revision integer not null default 0 check (revision >= 0),
  schema_version smallint not null default 1 check (schema_version = 1),
  payload jsonb not null default '{}'::jsonb check (
    jsonb_typeof(payload) = 'object' and octet_length(payload::text) <= 10000000
  ),
  updated_at timestamptz not null default now()
);

revoke all on public.bbf_learning_state from public, anon, authenticated;
grant select, insert, update on public.bbf_learning_state to authenticated;
alter table public.bbf_learning_state enable row level security;
alter table public.bbf_learning_state force row level security;

create policy bbf_read_own on public.bbf_learning_state for select to authenticated
  using ((select auth.uid()) = user_id);
create policy bbf_insert_own on public.bbf_learning_state for insert to authenticated
  with check ((select auth.uid()) = user_id and revision = 0);
create policy bbf_update_own on public.bbf_learning_state for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create function public.bbf_set_revision() returns trigger
language plpgsql security invoker set search_path = ''
as $$
begin
  if new.revision <> old.revision + 1 then
    raise exception 'Invalid BBF revision' using errcode = '40001';
  end if;
  new.updated_at := statement_timestamp();
  return new;
end;
$$;
revoke all on function public.bbf_set_revision() from public, anon, authenticated;
create trigger bbf_revision before update on public.bbf_learning_state
for each row execute function public.bbf_set_revision();

commit;
