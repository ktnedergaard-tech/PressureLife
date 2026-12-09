-- Push-påmindelser uden manuelt opsatte secrets:
--  * cron-hemmeligheden genereres i databasen,
--  * VAPID-nøgleparret genereres af send-reminders første gang og gemmes her (name = 'vapid', JSON).
create schema if not exists app_private;
revoke all on schema app_private from public, anon, authenticated;

create table if not exists app_private.app_secrets (
  name text primary key,
  value text not null,
  created_at timestamptz not null default now()
);
alter table app_private.app_secrets enable row level security;

insert into app_private.app_secrets (name, value)
values ('cron_secret', replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''))
on conflict (name) do nothing;

-- Kun service_role (edge functions) må læse/skrive hemmeligheder.
create or replace function public.app_secret_get(p_name text) returns text
language sql security definer set search_path = '' stable as $$
  select value from app_private.app_secrets where name = p_name
$$;
create or replace function public.app_secret_set_if_absent(p_name text, p_value text) returns text
language plpgsql security definer set search_path = '' as $$
begin
  insert into app_private.app_secrets (name, value) values (p_name, p_value) on conflict (name) do nothing;
  return (select value from app_private.app_secrets where name = p_name);
end $$;
revoke all on function public.app_secret_get(text) from public, anon, authenticated;
revoke all on function public.app_secret_set_if_absent(text, text) from public, anon, authenticated;
grant execute on function public.app_secret_get(text) to service_role;
grant execute on function public.app_secret_set_if_absent(text, text) to service_role;

-- Den offentlige VAPID-nøgle er ikke hemmelig; appen henter den herfra.
create or replace function public.vapid_public_key() returns text
language sql security definer set search_path = '' stable as $$
  select value::jsonb ->> 'publicKey' from app_private.app_secrets where name = 'vapid'
$$;
revoke all on function public.vapid_public_key() from public, anon;
grant execute on function public.vapid_public_key() to authenticated;

-- Kør send-reminders hvert 5. minut.
select cron.unschedule(jobid) from cron.job where jobname = 'pressurelife-send-reminders';
select cron.schedule('pressurelife-send-reminders', '*/5 * * * *', $cron$
  select net.http_post(
    url := 'https://vxpumefiuuskozjenirk.supabase.co/functions/v1/send-reminders',
    headers := jsonb_build_object('Content-Type', 'application/json',
      'x-cron-secret', (select value from app_private.app_secrets where name = 'cron_secret')),
    body := '{}'::jsonb
  );
$cron$);
