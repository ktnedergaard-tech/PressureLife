-- PressureLife AI – initial skema
-- Alle tabeller med sundhedsdata har Row Level Security: en bruger kan kun se og ændre egne rækker.
-- Data krypteres "at rest" af Supabase (AES-256) og "in transit" via TLS.
-- Integrations-tokens ligger i en separat tabel, som klienten slet ikke har adgang til.

create extension if not exists pgcrypto;

-- Hjælpefunktion til updated_at
create or replace function public.set_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;

-- PROFIL --------------------------------------------------------------------
create table public.profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  display_name text,
  birth_year int check (birth_year between 1900 and 2100),
  sex text check (sex in ('male','female','other')),
  height_cm numeric(5,1) check (height_cm between 50 and 260),
  weight_kg numeric(5,1) check (weight_kg between 20 and 400),
  target_weight_kg numeric(5,1) check (target_weight_kg between 20 and 400),
  baseline_sys int check (baseline_sys between 50 and 300),
  baseline_dia int check (baseline_dia between 20 and 200),
  resting_hr int check (resting_hr between 20 and 250),
  activity_level text check (activity_level in ('sedentary','light','moderate','active','very_active')),
  sleep_hours numeric(3,1),
  sleep_quality int check (sleep_quality between 1 and 5),
  alcohol_units_week numeric(4,1),
  health_goals text[] not null default '{}',
  target_sys int,
  target_dia int,
  doctor_target boolean not null default false,
  limitations text,
  step_goal int default 8000,
  reminder_times text[] not null default '{07:30,21:00}',
  onboarded_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger profiles_updated before update on public.profiles for each row execute function public.set_updated_at();

-- BLODTRYK -------------------------------------------------------------------
create table public.bp_readings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  measured_at timestamptz not null,
  systolic int not null check (systolic between 50 and 300),
  diastolic int not null check (diastolic between 20 and 200),
  pulse int check (pulse between 20 and 250),
  period text not null check (period in ('morning','afternoon','evening','night')),
  session_id uuid,
  stress int check (stress between 1 and 5),
  symptoms text[] not null default '{}',
  note text,
  source text not null default 'manual',
  ocr_confidence numeric(3,2),
  is_demo boolean not null default false,
  created_at timestamptz not null default now()
);
create index on public.bp_readings (user_id, measured_at desc);
-- Forhindrer dubletter ved import fra integrationer
create unique index bp_readings_source_time on public.bp_readings (user_id, source, measured_at);

-- GENERISKE SUNDHEDSDATA (manuelle + importerede) -----------------------------
create table public.health_metrics (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  date date not null,
  type text not null check (type in ('sleep_hours','sleep_quality','steps','exercise_min','weight_kg','resting_hr','hrv_ms','alcohol_units','stress','salt_level','active_kcal')),
  value numeric not null,
  source text not null default 'manual',
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  unique (user_id, date, type, source)
);
create index on public.health_metrics (user_id, date desc);

-- MEDICIN --------------------------------------------------------------------
create table public.medications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null,
  dose text not null default '',
  times text[] not null default '{}',
  active boolean not null default true,
  reminders boolean not null default true,
  start_date date,
  notes text,
  is_demo boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.medication_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  medication_id uuid not null references public.medications(id) on delete cascade,
  scheduled_for timestamptz not null,
  status text not null check (status in ('taken','skipped')),
  logged_at timestamptz not null default now(),
  is_demo boolean not null default false,
  unique (medication_id, scheduled_for)
);

create table public.side_effects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  medication_id uuid references public.medications(id) on delete set null,
  occurred_at timestamptz not null default now(),
  description text not null,
  severity int not null check (severity between 1 and 3),
  is_demo boolean not null default false
);

-- KOST -----------------------------------------------------------------------
create table public.meals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  eaten_at timestamptz not null default now(),
  meal_type text not null check (meal_type in ('breakfast','lunch','dinner','snack')),
  title text not null,
  items jsonb not null default '[]',
  kcal numeric not null default 0,
  protein_g numeric not null default 0,
  carbs_g numeric not null default 0,
  fat_g numeric not null default 0,
  sodium_mg numeric,
  bp_friendly_score int,
  ai_notes text,
  scale_reference text,
  confidence numeric(3,2),
  is_demo boolean not null default false,
  created_at timestamptz not null default now()
);

-- MÅL ------------------------------------------------------------------------
create table public.goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  kind text not null check (kind in ('bp','weight','sleep','exercise','stress','diet','steps')),
  title text not null,
  start_value numeric,
  target_value numeric,
  unit text,
  deadline date,
  status text not null default 'active' check (status in ('active','done','archived')),
  is_demo boolean not null default false,
  created_at timestamptz not null default now()
);

-- AI ------------------------------------------------------------------------
create table public.chat_messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  role text not null check (role in ('user','assistant')),
  content text not null,
  created_at timestamptz not null default now()
);
create index on public.chat_messages (user_id, created_at);

create table public.daily_plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  date date not null,
  items jsonb not null default '[]',
  ai_note text,
  generated_by text not null default 'rules',
  created_at timestamptz not null default now(),
  unique (user_id, date)
);

create table public.weekly_reports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  week_start date not null,
  data jsonb not null,
  ai_summary text,
  created_at timestamptz not null default now(),
  unique (user_id, week_start)
);

-- SAMTYKKE (GDPR art. 9 – udtrykkeligt samtykke til helbredsdata) ---------
create table public.consents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  kind text not null check (kind in ('health_data','ai_processing','integrations','notifications')),
  granted boolean not null,
  version text not null,
  updated_at timestamptz not null default now(),
  unique (user_id, kind)
);

-- INTEGRATIONER -------------------------------------------------------------
create table public.integration_connections (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  provider text not null,
  status text not null default 'connected' check (status in ('connected','error','revoked')),
  connected_at timestamptz not null default now(),
  last_sync_at timestamptz,
  last_error text,
  unique (user_id, provider)
);

-- Tokens: INGEN klientadgang (kun service role i Edge Functions)
create table public.integration_tokens (
  user_id uuid not null references auth.users(id) on delete cascade,
  provider text not null,
  access_token text not null,
  refresh_token text,
  expires_at timestamptz,
  scope text,
  external_user_id text,
  updated_at timestamptz not null default now(),
  primary key (user_id, provider)
);

create table public.oauth_states (
  state text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  provider text not null,
  redirect_to text not null,
  created_at timestamptz not null default now()
);

-- PUSH-NOTIFIKATIONER ----------------------------------------------------------
create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  tz_offset_min int not null default 60,
  created_at timestamptz not null default now()
);

create table public.reminder_log (
  user_id uuid not null references auth.users(id) on delete cascade,
  key text not null,
  sent_at timestamptz not null default now(),
  primary key (user_id, key)
);

-- AUDIT (dataudtræk/sletning) ------------------------------------------------
create table public.audit_log (
  id bigserial primary key,
  user_id uuid,
  action text not null,
  created_at timestamptz not null default now()
);

-- ROW LEVEL SECURITY ---------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['profiles','bp_readings','health_metrics','medications','medication_logs','side_effects',
                           'meals','goals','chat_messages','daily_plans','weekly_reports','consents','push_subscriptions']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy "own_select" on public.%I for select using (auth.uid() = user_id)', t);
    execute format('create policy "own_insert" on public.%I for insert with check (auth.uid() = user_id)', t);
    execute format('create policy "own_update" on public.%I for update using (auth.uid() = user_id) with check (auth.uid() = user_id)', t);
    execute format('create policy "own_delete" on public.%I for delete using (auth.uid() = user_id)', t);
  end loop;
end $$;

-- Klienten må læse og afbryde egne forbindelser, men ikke oprette dem (sker via OAuth-callback)
alter table public.integration_connections enable row level security;
create policy "own_select" on public.integration_connections for select using (auth.uid() = user_id);
create policy "own_delete" on public.integration_connections for delete using (auth.uid() = user_id);

alter table public.integration_tokens enable row level security;  -- ingen policies = ingen klientadgang
alter table public.oauth_states enable row level security;
alter table public.reminder_log enable row level security;
alter table public.audit_log enable row level security;

-- profiles.user_id default
alter table public.profiles alter column user_id set default auth.uid();

-- Sletning af konto (GDPR art. 17): sletter auth-brugeren; alle data følger med via ON DELETE CASCADE.
create or replace function public.delete_my_account() returns void
language plpgsql security definer set search_path = public, auth as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'not authenticated'; end if;
  insert into public.audit_log(user_id, action) values (uid, 'account_deleted');
  delete from auth.users where id = uid;
end $$;
revoke all on function public.delete_my_account() from public;
grant execute on function public.delete_my_account() to authenticated;

-- Opbevaring af måltidsbilleder er ikke nødvendig: billeder analyseres og kasseres (dataminimering).

-- PÅMINDELSER via pg_cron + pg_net (aktivér udvidelserne i Supabase Dashboard og indsæt projekt-URL og CRON_SECRET):
-- select cron.schedule('pl-reminders', '*/5 * * * *', $$
--   select net.http_post(url := 'https://YOUR-PROJECT.supabase.co/functions/v1/send-reminders',
--     headers := '{"x-cron-secret":"YOUR_CRON_SECRET","Content-Type":"application/json"}'::jsonb, body := '{}'::jsonb) $$);
