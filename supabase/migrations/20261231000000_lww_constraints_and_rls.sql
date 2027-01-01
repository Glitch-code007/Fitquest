-- Versioned incremental migration: server updated_at, LWW support, constraints,
-- user_id indexes and idempotent RLS policies.
-- Non-destructive: never drops tables, truncates data, or deletes user rows.

begin;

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

commit;
