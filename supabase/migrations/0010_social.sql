-- Social media: plan posts, preview the feed, log the numbers.
-- Everything belongs to a brand, so one person can run their own account
-- and several brands side by side.

create table public.social_brands (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (length(name) between 1 and 60),
  handle text check (handle is null or length(handle) <= 40),
  bio text check (bio is null or length(bio) <= 300),
  link text check (link is null or length(link) <= 200),
  color text not null default 'sage' check (length(color) <= 20),
  -- content pillars, e.g. {Tips,Case study,BTS}
  pillars text[] not null default '{}',
  -- posts per week wanted, by platform: {"ig": 3, "tt": 2}
  weekly_goals jsonb not null default '{}',
  following jsonb not null default '{}',
  sort_order double precision not null default 0,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  unique (id, user_id)
);
create index social_brands_user on public.social_brands (user_id);

create table public.social_posts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  brand_id uuid not null,
  title text not null check (length(title) between 1 and 120),
  platform text not null check (platform in ('ig', 'tt', 'fb', 'yt', 'x', 'line', 'other')),
  format text not null default 'post' check (format in ('post', 'reel', 'carousel', 'story', 'video', 'live')),
  status text not null default 'idea' check (status in ('idea', 'drafting', 'ready', 'scheduled', 'posted')),
  date date,
  time text check (time is null or time ~ '^[0-2][0-9]:[0-5][0-9]$'),
  caption text check (caption is null or length(caption) <= 5000),
  hashtags text check (hashtags is null or length(hashtags) <= 1000),
  pillar text check (pillar is null or length(pillar) <= 40),
  asset_url text check (asset_url is null or length(asset_url) <= 500),
  post_url text check (post_url is null or length(post_url) <= 500),
  cover_path text check (cover_path is null or length(cover_path) <= 300),
  checklist jsonb not null default '[]',
  reach integer check (reach is null or reach >= 0),
  likes integer check (likes is null or likes >= 0),
  comments integer check (comments is null or comments >= 0),
  saves integer check (saves is null or saves >= 0),
  shares integer check (shares is null or shares >= 0),
  posted_at timestamptz,
  sort_order double precision not null default 0,
  created_at timestamptz not null default now(),
  foreign key (brand_id, user_id) references public.social_brands (id, user_id) on delete cascade
);
create index social_posts_brand_date on public.social_posts (brand_id, date);
create index social_posts_user_date on public.social_posts (user_id, date);

create table public.social_ideas (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  brand_id uuid not null,
  text text not null check (length(text) between 1 and 200),
  pillar text check (pillar is null or length(pillar) <= 40),
  platforms text[] not null default '{}',
  pinned boolean not null default false,
  created_at timestamptz not null default now(),
  foreign key (brand_id, user_id) references public.social_brands (id, user_id) on delete cascade
);
create index social_ideas_brand on public.social_ideas (brand_id);

-- Follower counts, typed in whenever the person checks.
create table public.social_followers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  brand_id uuid not null,
  platform text not null check (platform in ('ig', 'tt', 'fb', 'yt', 'x', 'line', 'other')),
  date date not null,
  followers integer not null check (followers >= 0),
  created_at timestamptz not null default now(),
  unique (brand_id, platform, date),
  foreign key (brand_id, user_id) references public.social_brands (id, user_id) on delete cascade
);

alter table public.social_brands enable row level security;
alter table public.social_posts enable row level security;
alter table public.social_ideas enable row level security;
alter table public.social_followers enable row level security;
create policy "own social brands" on public.social_brands
  for all using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "own social posts" on public.social_posts
  for all using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "own social ideas" on public.social_ideas
  for all using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "own social followers" on public.social_followers
  for all using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
revoke all on public.social_brands, public.social_posts, public.social_ideas, public.social_followers from anon;

-- Cover images: a private bucket, one folder per person.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('social-covers', 'social-covers', false, 5242880, '{image/jpeg,image/png,image/webp,image/gif}')
on conflict (id) do nothing;

create policy "own social covers read" on storage.objects for select to authenticated
  using (bucket_id = 'social-covers' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "own social covers write" on storage.objects for insert to authenticated
  with check (bucket_id = 'social-covers' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "own social covers update" on storage.objects for update to authenticated
  using (bucket_id = 'social-covers' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "own social covers delete" on storage.objects for delete to authenticated
  using (bucket_id = 'social-covers' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- Social is a new section, on for everyone.
alter table public.profiles alter column sections set default '{tasks,calendar,routines,habits,money,goals,social}';
update public.profiles set sections = array_append(sections, 'social') where not ('social' = any (sections));
