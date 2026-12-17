-- Every 5 minutes: send queued posts and refresh numbers (the "meta" Edge Function, action "run").
create extension if not exists pg_cron;
create extension if not exists pg_net;

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
create table if not exists private.settings (key text primary key, value text not null);
insert into private.settings (key, value)
values ('meta_cron_key', encode(extensions.gen_random_bytes(24), 'hex'))
on conflict (key) do nothing;

-- Lets the Edge Function (service role) check the key without reading it.
create or replace function public.meta_cron_key_ok(k text)
returns boolean
language sql
security definer
set search_path = ''
as $$
  select exists (select 1 from private.settings where key = 'meta_cron_key' and value = k);
$$;
revoke all on function public.meta_cron_key_ok(text) from public, anon, authenticated;
grant execute on function public.meta_cron_key_ok(text) to service_role;

select cron.unschedule('meta-run') where exists (select 1 from cron.job where jobname = 'meta-run');
select cron.schedule(
  'meta-run',
  '*/5 * * * *',
  $$
  select net.http_post(
    url := 'https://itorqvsjxqolbvyjkara.supabase.co/functions/v1/meta',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cron-key', (select value from private.settings where key = 'meta_cron_key')
    ),
    body := '{"action":"run"}'::jsonb,
    timeout_milliseconds := 60000
  );
  $$
);
