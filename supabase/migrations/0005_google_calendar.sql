-- A person's link to their Google Calendar (read-only). The app reads and
-- writes this row only from its server routes; the browser never selects it.

create table public.google_connections (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  google_email text,
  refresh_token text not null,
  access_token text,
  access_expires_at timestamptz,
  connected_at timestamptz not null default now()
);

alter table public.google_connections enable row level security;
create policy "own google connection" on public.google_connections
  for all using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

revoke all on public.google_connections from anon;
