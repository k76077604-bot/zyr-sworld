begin;

create table if not exists public.guestbook_letters (
  id bigint generated always as identity primary key,
  name text not null check (char_length(btrim(name)) between 1 and 24),
  message text not null check (char_length(btrim(message)) between 1 and 300),
  created_at timestamptz not null default now()
);

create schema if not exists guestbook_private;
revoke all on schema guestbook_private from public;
grant usage on schema guestbook_private to authenticated;
create table if not exists guestbook_private.admins (
  user_id uuid primary key references auth.users(id) on delete cascade
);
revoke all on guestbook_private.admins from public, anon, authenticated;

create or replace function guestbook_private.is_admin() returns boolean
  language sql stable security definer set search_path = ''
  as $$ select exists(select 1 from guestbook_private.admins where user_id = (select auth.uid())) $$;
revoke all on function guestbook_private.is_admin() from public, anon;
grant execute on function guestbook_private.is_admin() to authenticated;

alter table public.guestbook_letters enable row level security;
revoke all on public.guestbook_letters from public, anon, authenticated;
grant select on public.guestbook_letters to anon, authenticated;
grant insert (name, message) on public.guestbook_letters to anon, authenticated;
grant delete on public.guestbook_letters to authenticated;

drop policy if exists visitors_read on public.guestbook_letters;
create policy visitors_read on public.guestbook_letters
  for select to anon, authenticated using (true);
drop policy if exists visitors_write on public.guestbook_letters;
create policy visitors_write on public.guestbook_letters
  for insert to anon, authenticated with check (true);
drop policy if exists owner_delete on public.guestbook_letters;
create policy owner_delete on public.guestbook_letters
  for delete to authenticated using ((select guestbook_private.is_admin()));

create or replace function public.guestbook_is_admin() returns boolean
  language sql stable security invoker set search_path = ''
  as $$ select guestbook_private.is_admin() $$;
revoke all on function public.guestbook_is_admin() from public, anon;
grant execute on function public.guestbook_is_admin() to authenticated;

-- Add the administrator's Supabase Auth user UUID after creating that user:
-- insert into guestbook_private.admins (user_id) values ('THE-AUTH-USER-UUID')
-- on conflict do nothing;

commit;
