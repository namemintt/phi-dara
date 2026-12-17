-- Theme (light/dark/system) and colour palette, so every device looks the same.
alter table public.profiles add column appearance jsonb;
