-- Linking a brand to its real Instagram account and Facebook Page, so posts
-- can go out by themselves and numbers come back without typing.
-- Tokens are only ever read by the "meta" Edge Function (service role);
-- the browser can see that an account is linked, never its token.

create table public.social_accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  brand_id uuid not null,
  platform text not null check (platform in ('ig', 'fb')),
  external_id text not null,          -- IG user id / Page id
  owner_external_id text,             -- who granted it (IG user id / app-scoped FB user id)
  username text,
  name text,
  picture_url text,
  access_token text not null,
  token_expires_at timestamptz,
  connected_at timestamptz not null default now(),
  last_synced_at timestamptz,
  last_error text,
  unique (brand_id, platform),
  foreign key (brand_id, user_id) references public.social_brands (id, user_id) on delete cascade
);
create index social_accounts_user on public.social_accounts (user_id);
create index social_accounts_owner on public.social_accounts (owner_external_id);

alter table public.social_accounts enable row level security;
create policy "own social accounts" on public.social_accounts
  for all using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
revoke all on public.social_accounts from anon, authenticated;
grant select (id, brand_id, platform, external_id, username, name, picture_url, token_expires_at, connected_at, last_synced_at, last_error)
  on public.social_accounts to authenticated;
grant delete on public.social_accounts to authenticated;

-- Facebook may hand back several Pages; they wait here until the person picks one.
create table public.social_fb_pending (
  user_id uuid primary key references auth.users (id) on delete cascade,
  brand_id uuid not null,
  owner_external_id text,
  pages jsonb not null,
  created_at timestamptz not null default now()
);
alter table public.social_fb_pending enable row level security;
revoke all on public.social_fb_pending from anon, authenticated;

-- Posting state for each post.
alter table public.social_posts
  add column external_id text,
  add column image_url text check (image_url is null or length(image_url) <= 2000),
  add column publish_state text check (publish_state in ('queued', 'publishing', 'published', 'failed')),
  add column publish_at timestamptz,
  add column publish_error text check (publish_error is null or length(publish_error) <= 500);
create unique index social_posts_external on public.social_posts (brand_id, platform, external_id) where external_id is not null;
create index social_posts_queue on public.social_posts (publish_at) where publish_state = 'queued';
