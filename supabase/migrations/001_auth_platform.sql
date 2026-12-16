-- Techinika Auth Platform Tables & Row Level Security
-- Run this migration in your Supabase SQL editor to persist connected apps,
-- one-time authorization codes (with PKCE), and user device/session logs.

create table if not exists public.auth_apps (
  id uuid not null default gen_random_uuid(),
  name text not null,
  description text null,
  app_url text not null,
  client_id text not null unique,
  client_secret_hash text not null,
  client_secret_prefix text not null,
  allowed_origins text[] not null default '{}',
  redirect_uris text[] not null default '{}',
  allowed_scopes text[] not null default '{"profile:basic"}',
  owner_id uuid null,
  is_active boolean not null default true,
  is_system boolean not null default false,
  last_used_at timestamp with time zone null,
  created_at timestamp with time zone not null default now(),
  updated_at timestamp with time zone not null default now(),
  constraint auth_apps_pkey primary key (id)
);

create index if not exists idx_auth_apps_client_id on public.auth_apps (client_id);
create index if not exists idx_auth_apps_active on public.auth_apps (is_active);

alter table public.auth_apps enable row level security;

create table if not exists public.auth_codes (
  code_hash text not null,
  user_id uuid not null references auth.users (id) on delete cascade,
  client_id text not null,
  redirect_uri text null,
  code_challenge text null,
  code_challenge_method text null,
  expires_at timestamp with time zone not null,
  consumed_at timestamp with time zone null,
  created_at timestamp with time zone not null default now(),
  constraint auth_codes_pkey primary key (code_hash)
);

create index if not exists idx_auth_codes_expires_at on public.auth_codes (expires_at);

alter table public.auth_codes enable row level security;

create table if not exists public.auth_sessions (
  id uuid not null default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  device_name text not null,
  device_type text not null default 'desktop',
  browser text not null default 'Unknown',
  os text not null default 'Unknown',
  ip_address text null,
  user_agent text null,
  client_app_name text null,
  created_at timestamp with time zone not null default now(),
  last_active_at timestamp with time zone not null default now(),
  revoked_at timestamp with time zone null,
  constraint auth_sessions_pkey primary key (id)
);

create index if not exists idx_auth_sessions_user_id on public.auth_sessions (user_id);
create index if not exists idx_auth_sessions_active on public.auth_sessions (user_id, revoked_at);

alter table public.auth_sessions enable row level security;
