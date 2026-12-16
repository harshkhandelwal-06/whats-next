-- Shared AI for every signed-in user, with a daily limit per person.
-- Run this once in Supabase: SQL Editor -> paste -> Run. (setup.sql must have been run before.)
create table if not exists public.wn_ai_usage (
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null default (now() at time zone 'utc')::date,
  n int not null default 0,
  primary key (user_id, day)
);
alter table public.wn_ai_usage enable row level security;   -- no policies: only the server function (service role) can touch it

-- Adds one use for today and returns how many that makes. The function checks it against the limit.
create or replace function public.wn_ai_hit(p_user uuid) returns int
language plpgsql security definer set search_path = public as $$
declare c int;
begin
  insert into public.wn_ai_usage (user_id, day, n) values (p_user, (now() at time zone 'utc')::date, 1)
  on conflict (user_id, day) do update set n = public.wn_ai_usage.n + 1
  returning n into c;
  delete from public.wn_ai_usage where day < (now() at time zone 'utc')::date - 7;
  return c;
end $$;
revoke all on function public.wn_ai_hit(uuid) from public, anon, authenticated;
grant execute on function public.wn_ai_hit(uuid) to service_role;
