-- SixRush Supabase schema
-- Run this script in the Supabase SQL editor before deploying the app.

create extension if not exists pgcrypto;

create table if not exists public.scores (
  id uuid primary key default gen_random_uuid(),
  nickname text not null,
  six_count integer not null,
  percentage numeric(5, 2) not null,
  rarity text not null,
  ip_hash text null,
  user_agent_hash text null,
  created_at timestamp with time zone not null default now(),

  constraint scores_nickname_length_check
    check (char_length(nickname) between 3 and 18),
  constraint scores_nickname_format_check
    check (nickname ~ '^[A-Za-z0-9_-]+$'),
  constraint scores_reserved_nickname_check
    check (lower(nickname) not in (
      'admin',
      'moderator',
      'system',
      'null',
      'undefined',
      'sixrush'
    )),
  constraint scores_six_count_check
    check (six_count between 0 and 100),
  constraint scores_percentage_check
    check (percentage between 0 and 100),
  constraint scores_rarity_check
    check (rarity in ('Normal', 'Lucky', 'Rare', 'Epic', 'Legendary', 'Mythic'))
);

create index if not exists scores_leaderboard_sort_idx
  on public.scores (six_count desc, created_at asc);

create index if not exists scores_created_at_filter_idx
  on public.scores (created_at desc);

create index if not exists scores_daily_leaderboard_idx
  on public.scores (created_at asc, six_count desc);

alter table public.scores enable row level security;

-- The first version reads and writes through Next.js API routes only.
-- With RLS enabled and no anon/authenticated policies, direct browser access is denied.
revoke all on table public.scores from anon, authenticated;

grant select, insert on table public.scores to service_role;
