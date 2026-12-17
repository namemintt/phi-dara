-- Answers from the welcome steps shown after sign-up.
alter table public.profiles
  add column onboarded_at timestamptz,
  add column sections text[] not null default '{tasks,calendar,routines,habits}',
  add column reminders jsonb not null default '{"timed": true, "missed": true, "morningSummary": true, "morningTime": "07:30"}';
