-- Goals: three kinds.
--   steps  – a checklist; steps with a date also live in Tasks (task_id)
--   money  – a savings target, filled by money entries that carry goal_id
--   number – any count (books, km), filled by goal_logs

-- Let goals point at (id, user_id) so links stay within one person's data.
alter table public.tasks add constraint tasks_id_user unique (id, user_id);
alter table public.habits add constraint habits_id_user unique (id, user_id);

create table public.goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null check (length(title) between 1 and 80),
  why text check (why is null or length(why) <= 300),
  kind text not null check (kind in ('steps', 'money', 'number')),
  target_value numeric(14, 2) check (target_value is null or target_value > 0),
  unit text check (unit is null or length(unit) <= 20),
  target_date date,
  habit_id uuid,
  project_id uuid,
  pinned boolean not null default false,
  done_at timestamptz,
  sort_order double precision not null default 0,
  created_at timestamptz not null default now(),
  unique (id, user_id),
  foreign key (habit_id, user_id) references public.habits (id, user_id) on delete set null (habit_id),
  foreign key (project_id, user_id) references public.projects (id, user_id) on delete set null (project_id)
);
create index goals_user on public.goals (user_id);

create table public.goal_steps (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  goal_id uuid not null,
  title text not null check (length(title) between 1 and 200),
  due_date date,
  task_id uuid,
  done_at timestamptz,
  sort_order double precision not null default 0,
  created_at timestamptz not null default now(),
  foreign key (goal_id, user_id) references public.goals (id, user_id) on delete cascade,
  foreign key (task_id, user_id) references public.tasks (id, user_id) on delete set null (task_id)
);
create index goal_steps_goal on public.goal_steps (goal_id);

create table public.goal_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  goal_id uuid not null,
  date date not null,
  value numeric(14, 2) not null check (value <> 0),
  note text check (note is null or length(note) <= 200),
  created_at timestamptz not null default now(),
  foreign key (goal_id, user_id) references public.goals (id, user_id) on delete cascade
);
create index goal_logs_goal on public.goal_logs (goal_id);

alter table public.money_entries add column goal_id uuid;
alter table public.money_entries
  add constraint money_entries_goal_fk foreign key (goal_id, user_id)
  references public.goals (id, user_id) on delete set null (goal_id);
create index money_entries_goal on public.money_entries (goal_id) where goal_id is not null;

alter table public.goals enable row level security;
alter table public.goal_steps enable row level security;
alter table public.goal_logs enable row level security;
create policy "own goals" on public.goals
  for all using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "own goal steps" on public.goal_steps
  for all using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "own goal logs" on public.goal_logs
  for all using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
revoke all on public.goals, public.goal_steps, public.goal_logs from anon;

-- Goals is a new section, on for everyone.
alter table public.profiles alter column sections set default '{tasks,calendar,routines,habits,money,goals}';
update public.profiles set sections = array_append(sections, 'goals') where not ('goals' = any (sections));
