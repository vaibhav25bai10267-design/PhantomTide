-- Phantom Tide auth, operator data, game records, and public training leaderboard.
-- Safe to re-run. Apply through the Supabase SQL editor after enabling Email/OAuth.
create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  callsign text unique not null check (char_length(callsign) between 2 and 20),
  rank text not null default 'CADET' check (rank in ('CADET','RADAR OFFICER','MARITIME ANALYST','FLEET COMMANDER')),
  xp integer not null default 0 check (xp >= 0),
  created_at timestamptz not null default now()
);
alter table public.profiles enable row level security;
drop policy if exists "Profiles are public" on public.profiles;
create policy "Profiles are public" on public.profiles for select to anon, authenticated using (true);
drop policy if exists "Operators can create own base profile" on public.profiles;
create policy "Operators can create own base profile" on public.profiles for insert to authenticated
  with check (auth.uid() = id and rank = 'CADET' and xp = 0);
drop policy if exists "Operators can update own profile" on public.profiles;
create policy "Operators can update own profile" on public.profiles for update to authenticated
  using (auth.uid() = id) with check (auth.uid() = id);
revoke update on public.profiles from anon, authenticated;
grant update (callsign) on public.profiles to authenticated;

create or replace function public.create_operator_profile()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  requested text;
  clean_callsign text;
  inserted_count integer;
begin
  requested := coalesce(new.raw_user_meta_data ->> 'callsign', '');
  clean_callsign := trim(regexp_replace(requested, '[^A-Za-z0-9 _-]', '', 'g'));
  if char_length(clean_callsign) < 2 then
    clean_callsign := 'OP-' || upper(substr(encode(gen_random_bytes(5), 'hex'), 1, 8));
  end if;
  clean_callsign := substr(clean_callsign, 1, 20);
  loop
    insert into public.profiles (id, callsign) values (new.id, clean_callsign)
      on conflict (callsign) do nothing;
    get diagnostics inserted_count = row_count;
    exit when inserted_count = 1;
    clean_callsign := 'OP-' || upper(substr(encode(gen_random_bytes(5), 'hex'), 1, 8));
  end loop;
  return new;
end;
$$;
drop trigger if exists on_auth_user_created_phantom_tide on auth.users;
create trigger on_auth_user_created_phantom_tide after insert on auth.users
  for each row execute procedure public.create_operator_profile();

create table if not exists public.watchzones (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  lat double precision not null check (lat between -90 and 90),
  lng double precision not null check (lng between -180 and 180),
  radius_km integer not null check (radius_km between 1 and 500),
  created_at timestamptz not null default now()
);
alter table public.watchzones enable row level security;
drop policy if exists "Users read own watchzones" on public.watchzones;
create policy "Users read own watchzones" on public.watchzones for select to authenticated using (auth.uid() = user_id);
drop policy if exists "Users insert own watchzones" on public.watchzones;
create policy "Users insert own watchzones" on public.watchzones for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "Users delete own watchzones" on public.watchzones;
create policy "Users delete own watchzones" on public.watchzones for delete to authenticated using (auth.uid() = user_id);

create table if not exists public.case_notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  callsign text not null check (char_length(callsign) between 2 and 20),
  contact_id text not null check (char_length(contact_id) between 1 and 80),
  verdict text not null check (verdict in ('CONFIRMED ANOMALY','FALSE POSITIVE','NEEDS FOLLOW-UP')),
  note text not null check (char_length(note) between 1 and 500),
  created_at timestamptz not null default now()
);
alter table public.case_notes enable row level security;
drop policy if exists "Community notes are readable" on public.case_notes;
create policy "Community notes are readable" on public.case_notes for select to anon, authenticated using (true);
drop policy if exists "Users insert own case notes" on public.case_notes;
create policy "Users insert own case notes" on public.case_notes for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "Users delete own case notes" on public.case_notes;
create policy "Users delete own case notes" on public.case_notes for delete to authenticated using (auth.uid() = user_id);

create table if not exists public.saved_audits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  label text not null check (char_length(label) between 1 and 80),
  lat double precision not null check (lat between -90 and 90),
  lng double precision not null check (lng between -180 and 180),
  radius_km integer not null check (radius_km between 1 and 500),
  verdict text not null check (verdict in ('CLEAR_OF_LIVE_ALERTS','REVIEW_REQUIRED','PARTIAL_COVERAGE')),
  summary jsonb not null,
  created_at timestamptz not null default now()
);
alter table public.saved_audits add column if not exists share_id uuid default gen_random_uuid();
create unique index if not exists saved_audits_share_id_key on public.saved_audits (share_id);
alter table public.saved_audits enable row level security;
drop policy if exists "Users read own audits" on public.saved_audits;
create policy "Users read own audits" on public.saved_audits for select to authenticated using (auth.uid() = user_id);
drop policy if exists "Users insert own audits" on public.saved_audits;
create policy "Users insert own audits" on public.saved_audits for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "Users delete own audits" on public.saved_audits;
create policy "Users delete own audits" on public.saved_audits for delete to authenticated using (auth.uid() = user_id);

create table if not exists public.game_sessions (
  session_id uuid primary key,
  user_id uuid references auth.users(id) on delete cascade,
  mode text not null check (mode in ('LIVE','SIM')),
  started_at timestamptz not null,
  signature text not null,
  consumed_at timestamptz,
  expires_at timestamptz not null
);
alter table public.game_sessions enable row level security;
-- No client policies: session creation, verification, and one-time consumption use the server service key.

create table if not exists public.leaderboard (
  id uuid primary key default gen_random_uuid(),
  player_name text not null check (char_length(player_name) between 1 and 24),
  score integer not null check (score between 0 and 100000),
  accuracy_pct numeric(5,2) not null check (accuracy_pct between 0 and 100),
  ghosts_spotted integer not null check (ghosts_spotted between 0 and 5),
  created_at timestamptz not null default now()
);
alter table public.leaderboard add column if not exists user_id uuid references auth.users(id) on delete set null;
alter table public.leaderboard add column if not exists mode text not null default 'SIM';
alter table public.leaderboard add column if not exists accuracy integer not null default 0;
alter table public.leaderboard add column if not exists intercepts integer not null default 0;
alter table public.leaderboard add column if not exists xp_earned integer not null default 0;
alter table public.leaderboard enable row level security;
drop policy if exists "Leaderboard is publicly readable" on public.leaderboard;
create policy "Leaderboard is publicly readable" on public.leaderboard for select to anon, authenticated using (true);
drop policy if exists "Demo scores can be submitted publicly" on public.leaderboard;
drop policy if exists "Verified operators can submit scores" on public.leaderboard;
-- Score inserts are intentionally server-only after game-session verification.
