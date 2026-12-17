-- Option B: chosen tasks are copied to a "Phi Dara" calendar in Google.
alter table public.tasks
  add column google_sync boolean not null default false,
  add column google_event_id text;

alter table public.google_connections
  add column can_write boolean not null default false,
  -- the "Phi Dara" calendar the app made in the person's Google account
  add column write_calendar_id text;
