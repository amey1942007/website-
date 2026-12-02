-- Recruitment portal schema. Prefix recruit_ only.
-- Does not read or modify any pre-existing public tables.

create extension if not exists pgcrypto with schema extensions;

create table if not exists public.recruit_users (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  mobile text not null,
  entry_number text not null,
  hostel text not null,
  password_hash text not null,
  is_admin boolean not null default false,
  created_at timestamptz not null default now(),
  constraint recruit_users_name_len check (char_length(btrim(name)) between 1 and 80),
  constraint recruit_users_hostel_len check (char_length(btrim(hostel)) between 1 and 80),
  constraint recruit_users_entry_len check (char_length(btrim(entry_number)) between 1 and 32)
);

create unique index if not exists recruit_users_entry_lower_idx
  on public.recruit_users (lower(entry_number));

create table if not exists public.recruit_sessions (
  token text primary key,
  user_id uuid not null references public.recruit_users (id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);

create index if not exists recruit_sessions_user_idx
  on public.recruit_sessions (user_id);

create index if not exists recruit_sessions_expires_idx
  on public.recruit_sessions (expires_at);

create table if not exists public.recruit_progress (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.recruit_users (id) on delete cascade,
  ps_slug text not null,
  status text not null default 'in_progress',
  attempts integer not null default 0,
  best_score numeric,
  tests_passed integer,
  tests_total integer,
  current_level integer not null default 0,
  code text,
  text_answer text,
  links jsonb not null default '[]'::jsonb,
  files jsonb not null default '[]'::jsonb,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  submitted_at timestamptz,
  constraint recruit_progress_user_ps unique (user_id, ps_slug),
  constraint recruit_progress_status check (status in ('in_progress', 'submitted', 'completed')),
  constraint recruit_progress_attempts_nonneg check (attempts >= 0),
  constraint recruit_progress_level_nonneg check (current_level >= 0)
);

create index if not exists recruit_progress_user_idx
  on public.recruit_progress (user_id);

comment on table public.recruit_users is 'IITD Robotics 2026 recruitment accounts. Custom session auth, not auth.users.';
comment on table public.recruit_sessions is 'Opaque session tokens for the recruitment portal.';
comment on table public.recruit_progress is 'Per-user problem progress and submissions for the recruitment portal.';

revoke all on table public.recruit_users from public, anon, authenticated;
revoke all on table public.recruit_sessions from public, anon, authenticated;
revoke all on table public.recruit_progress from public, anon, authenticated;

alter table public.recruit_users enable row level security;
alter table public.recruit_sessions enable row level security;
alter table public.recruit_progress enable row level security;
