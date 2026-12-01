-- Phantom Tide demo leaderboard. Apply with the Supabase SQL editor.
create table if not exists public.leaderboard (
  id uuid primary key default gen_random_uuid(),
  player_name text not null check (char_length(player_name) between 1 and 24),
  score integer not null check (score between 0 and 100000),
  accuracy_pct numeric(5,2) not null check (accuracy_pct between 0 and 100),
  ghosts_spotted integer not null check (ghosts_spotted between 0 and 5),
  created_at timestamptz not null default now()
);

alter table public.leaderboard enable row level security;

drop policy if exists "Leaderboard is publicly readable" on public.leaderboard;
create policy "Leaderboard is publicly readable"
  on public.leaderboard for select to anon, authenticated using (true);

drop policy if exists "Demo scores can be submitted publicly" on public.leaderboard;
create policy "Demo scores can be submitted publicly"
  on public.leaderboard for insert to anon, authenticated with check (
    char_length(player_name) between 1 and 24
    and score between 0 and 100000
    and accuracy_pct between 0 and 100
    and ghosts_spotted between 0 and 5
  );
