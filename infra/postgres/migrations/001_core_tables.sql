-- LingBase Migration 001: Core control plane tables
-- Applied: automatically on startup
-- Rollback: not supported for initial schema (use pg_dump backup)

create extension if not exists pgcrypto;

create schema if not exists lingbase_control;

create table if not exists lingbase_control.projects (
  id text primary key,
  name text not null,
  region text not null default 'local',
  status text not null default 'active',
  owner_account_id text,
  created_at timestamptz not null default now()
);

create table if not exists lingbase_control.platform_accounts (
  id text primary key,
  email text not null,
  password_hash text not null,
  role text not null default 'user',
  status text not null default 'active',
  plan text not null default 'free',
  created_at timestamptz not null default now(),
  last_sign_in_at timestamptz
);

create unique index if not exists platform_accounts_email_idx
  on lingbase_control.platform_accounts (lower(email));

create table if not exists lingbase_control.platform_sessions (
  id text primary key,
  account_id text not null references lingbase_control.platform_accounts(id) on delete cascade,
  token_hash text not null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  revoked_at timestamptz
);

create unique index if not exists platform_sessions_token_hash_idx
  on lingbase_control.platform_sessions (token_hash);

create table if not exists lingbase_control.project_api_keys (
  id text primary key,
  project_id text not null references lingbase_control.projects(id) on delete cascade,
  name text not null,
  key_hash text not null,
  key_prefix text not null,
  created_at timestamptz not null default now(),
  last_used_at timestamptz,
  revoked_at timestamptz
);
