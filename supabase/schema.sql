-- ===========================================================================
-- FITQUEST -- Supabase / PostgreSQL schema (canonical source of truth)
-- ===========================================================================
-- Local-first persistence lives in browser localStorage (Zustand `persist`).
-- Supabase provides optional multi-device sync through src/lib/supabase/sync.ts.
--
-- Fresh database:
--   Run this file once in the Supabase SQL editor (or via Supabase CLI).
--
-- Existing database:
--   Re-running this file is safe and non-destructive, or apply the incremental
--   scripts in supabase/migrations/ in order. Every table enforces Row Level
--   Security so `auth.uid()` can only access its own rows.
--
-- Future changes:
--   Add versioned files under supabase/migrations/ and fold them into this file
--   so fresh installs and upgraded installs converge on the same schema.
-- ===========================================================================

-- ---------------------------------------------------------------------------
-- Canonical tables
-- ---------------------------------------------------------------------------

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null default 'Athlete',
  email text not null default '',
  avatar text not null default 'A',
  height_cm numeric not null default 178 constraint profiles_height_cm_check check (height_cm >= 0),
  weight_kg numeric not null default 80 constraint profiles_weight_kg_check check (weight_kg >= 0),
  age integer not null default 28 constraint profiles_age_check check (age >= 0),
  goal_weight_kg numeric not null default 75 constraint profiles_goal_weight_kg_check check (goal_weight_kg >= 0),
  units text not null default 'metric' constraint profiles_units_check check (units in ('metric', 'imperial')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.user_settings (
  user_id uuid primary key references auth.users(id) on delete cascade,
  scoring jsonb not null default '{
    "exerciseXp": 5,
    "workoutXp": 50,
    "dailyGoalsXp": 25,
    "dailyQuestXp": 25,
    "weeklyMissionXp": 100,
    "pointsPerXp": 1
  }'::jsonb,
  streak_milestones integer[] not null default '{3,7,14,30,60,100}',
  show_sample_data boolean not null default true,
  sound_effects boolean not null default true,
  theme text not null default 'midnight',
  updated_at timestamptz not null default now()
);

create table if not exists public.custom_exercises (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  category text not null,
  muscle_groups text[] not null default '{}',
  equipment text not null default 'None',
  difficulty text not null default 'Beginner',
  instructions text[] not null default '{}',
  tips text,
  default_sets integer not null default 3 constraint custom_exercises_default_sets_check check (default_sets >= 0),
  default_reps integer not null default 10 constraint custom_exercises_default_reps_check check (default_reps >= 0),
  is_timed boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.sessions (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  date date not null,
  title text not null default 'Custom Workout',
  kind text not null default 'workout' constraint sessions_kind_check check (kind in ('workout', 'rest')),
  focus text not null default 'Full Body' constraint sessions_focus_check check (
    focus in (
      'Chest', 'Back', 'Shoulders', 'Arms', 'Biceps', 'Triceps',
      'Legs', 'Core', 'Full Body', 'Cardio', 'Rest and Recovery', 'Custom'
    )
  ),
  completed boolean not null default false,
  completed_at timestamptz,
  duration_minutes integer constraint sessions_duration_minutes_check check (duration_minutes is null or duration_minutes >= 0),
  notes text,
  is_sample boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.session_exercises (
  id text primary key,
  session_id text not null references public.sessions(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  exercise_id text not null,
  name text not null,
  sets integer not null default 3 constraint session_exercises_sets_check check (sets >= 0),
  reps integer not null default 10 constraint session_exercises_reps_check check (reps >= 0),
  weight numeric not null default 0 constraint session_exercises_weight_check check (weight >= 0),
  rest_seconds integer not null default 60 constraint session_exercises_rest_seconds_check check (rest_seconds >= 0),
  completed boolean not null default false,
  notes text,
  position integer not null default 0 constraint session_exercises_position_check check (position >= 0),
  updated_at timestamptz not null default now()
);

create table if not exists public.goals (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  type text not null constraint goals_type_check check (
    type in ('weekly-frequency', 'strength', 'weight', 'cardio-duration', 'cardio-distance', 'consistency', 'custom')
  ),
  title text not null,
  description text not null default '',
  target numeric not null default 0 constraint goals_target_check check (target >= 0),
  current numeric not null default 0 constraint goals_current_check check (current >= 0),
  unit text not null default 'units',
  deadline date,
  start_value numeric,
  completed boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.weight_log (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  date date not null,
  weight_kg numeric not null constraint weight_log_weight_kg_check check (weight_kg >= 0),
  updated_at timestamptz not null default now(),
  constraint weight_log_user_id_date_key unique (user_id, date)
);

create table if not exists public.achievements (
  user_id uuid not null references auth.users(id) on delete cascade,
  achievement_id text not null,
  unlocked_at timestamptz not null default now(),
  primary key (user_id, achievement_id)
);

create table if not exists public.custom_rewards (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  description text not null default '',
  cost integer not null default 100 constraint custom_rewards_cost_check check (cost >= 0),
  category text not null default 'custom',
  icon text not null default 'Gift',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.redemptions (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  reward_id text not null,
  reward_name text not null,
  cost integer not null constraint redemptions_cost_check check (cost >= 0),
  redeemed_at timestamptz not null default now()
);

create table if not exists public.quest_claims (
  user_id uuid not null references auth.users(id) on delete cascade,
  quest_id text not null,
  period_key text not null,
  claimed_at timestamptz not null default now(),
  primary key (user_id, quest_id, period_key)
);

create table if not exists public.activity (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  type text not null,
  dedupe_key text not null,
  description text not null,
  xp integer not null default 0 constraint activity_xp_check check (xp >= 0),
  points integer not null default 0 constraint activity_points_check check (points >= 0),
  date date not null,
  at timestamptz not null default now(),
  constraint activity_user_id_dedupe_key_key unique (user_id, dedupe_key)
);

-- ---------------------------------------------------------------------------
-- Idempotent upgrades for databases created by an earlier schema.sql
-- ---------------------------------------------------------------------------

alter table public.profiles          add column if not exists updated_at timestamptz not null default now();
alter table public.user_settings     add column if not exists updated_at timestamptz not null default now();
alter table public.user_settings     add column if not exists theme text not null default 'midnight';
alter table public.custom_exercises  add column if not exists updated_at timestamptz not null default now();
alter table public.sessions          add column if not exists updated_at timestamptz not null default now();
alter table public.session_exercises add column if not exists updated_at timestamptz not null default now();
alter table public.goals             add column if not exists updated_at timestamptz not null default now();
alter table public.weight_log        add column if not exists updated_at timestamptz not null default now();
alter table public.custom_rewards    add column if not exists updated_at timestamptz not null default now();

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.weight_log'::regclass
      and conname = 'weight_log_user_id_date_key'
  ) then
    begin
      alter table public.weight_log
        add constraint weight_log_user_id_date_key unique (user_id, date);
    exception
      when unique_violation then
        null;
    end;
  end if;
end $$;

do $$
declare
  checks text[][] := array[
    array['profiles', 'profiles_units_check', 'units in (''metric'', ''imperial'')'],
    array['profiles', 'profiles_weight_kg_check', 'weight_kg >= 0'],
    array['profiles', 'profiles_height_cm_check', 'height_cm >= 0'],
    array['profiles', 'profiles_age_check', 'age >= 0'],
    array['profiles', 'profiles_goal_weight_kg_check', 'goal_weight_kg >= 0'],
    array['custom_exercises', 'custom_exercises_default_sets_check', 'default_sets >= 0'],
    array['custom_exercises', 'custom_exercises_default_reps_check', 'default_reps >= 0'],
    array['sessions', 'sessions_kind_check', 'kind in (''workout'', ''rest'')'],
    array['sessions', 'sessions_focus_check', 'focus in (''Chest'', ''Back'', ''Shoulders'', ''Arms'', ''Biceps'', ''Triceps'', ''Legs'', ''Core'', ''Full Body'', ''Cardio'', ''Rest and Recovery'', ''Custom'')'],
    array['sessions', 'sessions_duration_minutes_check', 'duration_minutes is null or duration_minutes >= 0'],
    array['session_exercises', 'session_exercises_sets_check', 'sets >= 0'],
    array['session_exercises', 'session_exercises_reps_check', 'reps >= 0'],
    array['session_exercises', 'session_exercises_weight_check', 'weight >= 0'],
    array['session_exercises', 'session_exercises_rest_seconds_check', 'rest_seconds >= 0'],
    array['session_exercises', 'session_exercises_position_check', 'position >= 0'],
    array['goals', 'goals_type_check', 'type in (''weekly-frequency'', ''strength'', ''weight'', ''cardio-duration'', ''cardio-distance'', ''consistency'', ''custom'')'],
    array['goals', 'goals_target_check', 'target >= 0'],
    array['goals', 'goals_current_check', 'current >= 0'],
    array['weight_log', 'weight_log_weight_kg_check', 'weight_kg >= 0'],
    array['custom_rewards', 'custom_rewards_cost_check', 'cost >= 0'],
    array['redemptions', 'redemptions_cost_check', 'cost >= 0'],
    array['activity', 'activity_xp_check', 'xp >= 0'],
    array['activity', 'activity_points_check', 'points >= 0']
  ];
  entry text[];
begin
  foreach entry slice 1 in array checks
  loop
    if not exists (
      select 1 from pg_constraint
      where conrelid = to_regclass(format('public.%I', entry[1]))
        and conname = entry[2]
    ) then
      execute format(
        'alter table public.%I add constraint %I check (%s) not valid',
        entry[1], entry[2], entry[3]
      );
    end if;

    begin
      execute format('alter table public.%I validate constraint %I', entry[1], entry[2]);
    exception
      when check_violation then
        null;
    end;
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- Indexes
-- Existing composite indexes on (user_id, date) for sessions/activity and the
-- (session_id) index are kept; no redundant single-column indexes are added
-- for those columns beyond the explicit user_id indexes below.
-- ---------------------------------------------------------------------------

create index if not exists sessions_user_date_idx on public.sessions(user_id, date);
create index if not exists session_exercises_session_idx on public.session_exercises(session_id);
create index if not exists activity_user_date_idx on public.activity(user_id, date);

create index if not exists session_exercises_user_id_idx on public.session_exercises(user_id);
create index if not exists goals_user_id_idx on public.goals(user_id);
create index if not exists weight_log_user_id_idx on public.weight_log(user_id);
create index if not exists achievements_user_id_idx on public.achievements(user_id);
create index if not exists redemptions_user_id_idx on public.redemptions(user_id);
create index if not exists quest_claims_user_id_idx on public.quest_claims(user_id);
create index if not exists custom_rewards_user_id_idx on public.custom_rewards(user_id);
create index if not exists custom_exercises_user_id_idx on public.custom_exercises(user_id);

-- ---------------------------------------------------------------------------
-- Server-generated updated_at maintenance
-- Uses clock_timestamp() so sequential updates within one transaction still
-- receive distinct, strictly server-generated timestamps for last-write-wins.
-- ---------------------------------------------------------------------------

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at := clock_timestamp();
  return new;
end;
$$;

do $$
declare
  t text;
begin
  foreach t in array array[
    'profiles',
    'user_settings',
    'custom_exercises',
    'sessions',
    'session_exercises',
    'goals',
    'weight_log',
    'custom_rewards'
  ]
  loop
    execute format('drop trigger if exists %I on public.%I', t || '_set_updated_at', t);
    execute format(
      'create trigger %I before insert or update on public.%I for each row execute function public.set_updated_at()',
      t || '_set_updated_at', t
    );
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- Row Level Security (idempotent drop + create; per-user isolation preserved)
-- ---------------------------------------------------------------------------

alter table public.profiles          enable row level security;
alter table public.user_settings     enable row level security;
alter table public.custom_exercises  enable row level security;
alter table public.sessions          enable row level security;
alter table public.session_exercises enable row level security;
alter table public.goals             enable row level security;
alter table public.weight_log        enable row level security;
alter table public.achievements      enable row level security;
alter table public.custom_rewards    enable row level security;
alter table public.redemptions       enable row level security;
alter table public.quest_claims      enable row level security;
alter table public.activity          enable row level security;

do $$
declare
  t text;
  owner_col text;
begin
  foreach t in array array[
    'profiles','user_settings','custom_exercises','sessions','session_exercises',
    'goals','weight_log','achievements','custom_rewards','redemptions',
    'quest_claims','activity'
  ]
  loop
    owner_col := case when t = 'profiles' then 'id' else 'user_id' end;

    execute format('drop policy if exists %I on public.%I', t || '_select', t);
    execute format(
      'create policy %I on public.%I for select using (auth.uid() = %I)',
      t || '_select', t, owner_col
    );

    execute format('drop policy if exists %I on public.%I', t || '_insert', t);
    execute format(
      'create policy %I on public.%I for insert with check (auth.uid() = %I)',
      t || '_insert', t, owner_col
    );

    execute format('drop policy if exists %I on public.%I', t || '_update', t);
    execute format(
      'create policy %I on public.%I for update using (auth.uid() = %I) with check (auth.uid() = %I)',
      t || '_update', t, owner_col, owner_col
    );

    execute format('drop policy if exists %I on public.%I', t || '_delete', t);
    execute format(
      'create policy %I on public.%I for delete using (auth.uid() = %I)',
      t || '_delete', t, owner_col
    );
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- Auto-create profile + settings when a new user signs up
-- ---------------------------------------------------------------------------

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, email, name)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', 'Athlete')
  )
  on conflict (id) do nothing;

  insert into public.user_settings (user_id)
  values (new.id)
  on conflict (user_id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
