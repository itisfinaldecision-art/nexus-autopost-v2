-- Run this SQL once in your Supabase SQL Editor

create extension if not exists "pgcrypto";

-- 1. Connected Social Accounts (Facebook Pages & LinkedIn)
create table if not exists public.social_accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  platform text not null check (platform in ('facebook', 'linkedin')),
  account_id text not null,          -- Facebook Page ID or LinkedIn Person URN
  account_name text not null,
  avatar_url text,
  access_token text not null,
  token_expires_at timestamptz,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(user_id, platform, account_id)
);

-- 2. 30-Day Missions
create table if not exists public.missions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  topic text not null,
  post_to_facebook boolean not null default true,
  post_to_linkedin boolean not null default true,
  start_date date not null default current_date,
  status text not null default 'active' check (status in ('active', 'completed', 'paused')),
  created_at timestamptz not null default now()
);

-- 3. 30 Daily Scheduled Posts
create table if not exists public.scheduled_posts (
  id uuid primary key default gen_random_uuid(),
  mission_id uuid not null references public.missions(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  day_number int not null check (day_number between 1 and 30),
  scheduled_for timestamptz not null,
  angle text not null,
  headline text not null,
  subtext text not null,
  visual_prompt text not null,
  ai_tone text not null,
  ai_accent_hex text not null default '#10B981',
  ai_template text not null default 'editorial',
  fb_caption text not null,
  li_caption text not null,
  image_url text,
  status text not null default 'scheduled' check (status in ('scheduled', 'published', 'failed')),
  fb_post_id text,
  li_post_id text,
  error_message text,
  published_at timestamptz,
  created_at timestamptz not null default now()
);

-- Enable Row Level Security (RLS)
alter table public.social_accounts enable row level security;
alter table public.missions enable row level security;
alter table public.scheduled_posts enable row level security;

-- Policies: Users can only see/manage their own data
create policy "Users manage own social accounts"
  on public.social_accounts for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users manage own missions"
  on public.missions for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users manage own scheduled posts"
  on public.scheduled_posts for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Create public Storage Bucket for rendered watermark-free 1080x1080 post images
insert into storage.buckets (id, name, public)
values ('post-images', 'post-images', true)
on conflict (id) do nothing;

create policy "Public read access for post-images"
  on storage.objects for select
  using (bucket_id = 'post-images');
