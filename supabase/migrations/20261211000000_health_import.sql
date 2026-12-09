-- Apple Health-import via iOS Genveje: hver bruger får en personlig nøgle, som genvejen sender med.
-- Kun et SHA-256-hash af nøglen gemmes.
create table if not exists public.health_import_tokens (
  user_id uuid primary key references auth.users(id) on delete cascade,
  token_hash text not null unique,
  created_at timestamptz not null default now(),
  last_used_at timestamptz
);
alter table public.health_import_tokens enable row level security;
create policy "own_select" on public.health_import_tokens for select to authenticated using ((select auth.uid()) = user_id);
create policy "own_delete" on public.health_import_tokens for delete to authenticated using ((select auth.uid()) = user_id);

-- Opretter (eller udskifter) brugerens nøgle og returnerer den i klartekst én gang.
create or replace function public.create_health_import_token() returns text
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); tok text;
begin
  if uid is null then raise exception 'not authenticated'; end if;
  tok := 'plh_' || replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
  insert into public.health_import_tokens (user_id, token_hash) values (uid, encode(extensions.digest(tok, 'sha256'), 'hex'))
  on conflict (user_id) do update set token_hash = excluded.token_hash, created_at = now(), last_used_at = null;
  return tok;
end $$;
revoke all on function public.create_health_import_token() from public, anon;
grant execute on function public.create_health_import_token() to authenticated;
