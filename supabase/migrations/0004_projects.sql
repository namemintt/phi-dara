-- Projects group tasks. A task may belong to one project (or none), and a
-- project task may have no date yet (it then shows only on its project).

create table public.projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (length(name) between 1 and 80),
  color text,
  description text check (description is null or length(description) <= 1000),
  due_date date,
  status text not null default 'active' check (status in ('active', 'done')),
  sort_order double precision not null default 0,
  created_at timestamptz not null default now(),
  -- lets tasks point at (id, user_id) so a task can only join its owner's project
  unique (id, user_id)
);
create index projects_user on public.projects (user_id);

alter table public.projects enable row level security;
create policy "own projects" on public.projects
  for all using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

alter table public.tasks add column project_id uuid;
-- Deleting a project keeps its tasks; they just lose the project.
alter table public.tasks
  add constraint tasks_project_fk foreign key (project_id, user_id)
  references public.projects (id, user_id) on delete set null (project_id);
create index tasks_project on public.tasks (project_id) where project_id is not null;

-- Only project tasks may be undated.
alter table public.tasks alter column date drop not null;
alter table public.tasks add constraint tasks_date_or_project check (date is not null or project_id is not null);
