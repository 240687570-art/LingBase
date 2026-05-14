import { Pool } from "pg";
import type { ApiConfig } from "./config.js";

export function createDbPool(config: ApiConfig): Pool {
  return new Pool({
    connectionString: config.databaseUrl,
    max: 10
  });
}

export async function ensureControlPlaneSchema(pool: Pool): Promise<void> {
  await pool.query(`
    create extension if not exists pgcrypto;

    create schema if not exists lingbase_control;

    create table if not exists lingbase_control.projects (
      id text primary key,
      name text not null,
      region text not null default 'local',
      status text not null default 'active',
      created_at timestamptz not null default now()
    );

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

    alter table lingbase_control.project_api_keys
      add column if not exists last_used_at timestamptz;

    create table if not exists lingbase_control.ai_provider_configs (
      id text primary key default gen_random_uuid()::text,
      provider text not null,
      base_url text,
      model text not null,
      enabled boolean not null default true,
      created_at timestamptz not null default now()
    );

    create table if not exists lingbase_control.auth_users (
      id text primary key,
      project_id text not null references lingbase_control.projects(id) on delete cascade,
      email text not null,
      password_hash text not null,
      status text not null default 'active',
      created_at timestamptz not null default now(),
      last_sign_in_at timestamptz,
      email_verified_at timestamptz
    );

    alter table lingbase_control.auth_users
      add column if not exists email_verified_at timestamptz;

    create unique index if not exists auth_users_project_email_idx
      on lingbase_control.auth_users (project_id, lower(email));

    create table if not exists lingbase_control.project_auth_configs (
      project_id text primary key references lingbase_control.projects(id) on delete cascade,
      email_password_enabled boolean not null default true,
      sign_up_enabled boolean not null default true,
      session_ttl_seconds integer not null default 604800,
      max_active_sessions_per_user integer not null default 5,
      updated_at timestamptz not null default now()
    );

    alter table lingbase_control.project_auth_configs
      add column if not exists max_active_sessions_per_user integer not null default 5;

    create table if not exists lingbase_control.auth_audit_logs (
      id text primary key,
      project_id text not null references lingbase_control.projects(id) on delete cascade,
      actor_type text not null,
      actor_id text,
      user_id text,
      action text not null,
      metadata jsonb not null default '{}'::jsonb,
      created_at timestamptz not null default now()
    );

    create index if not exists auth_audit_logs_project_created_idx
      on lingbase_control.auth_audit_logs (project_id, created_at desc);

    create table if not exists lingbase_control.auth_sessions (
      id text primary key,
      project_id text not null references lingbase_control.projects(id) on delete cascade,
      user_id text not null references lingbase_control.auth_users(id) on delete cascade,
      refresh_token_hash text not null,
      created_at timestamptz not null default now(),
      expires_at timestamptz not null,
      revoked_at timestamptz
    );

    create unique index if not exists auth_sessions_refresh_hash_idx
      on lingbase_control.auth_sessions (refresh_token_hash);

    create table if not exists lingbase_control.auth_password_reset_tokens (
      id text primary key,
      project_id text not null references lingbase_control.projects(id) on delete cascade,
      user_id text not null references lingbase_control.auth_users(id) on delete cascade,
      token_hash text not null,
      created_at timestamptz not null default now(),
      expires_at timestamptz not null,
      used_at timestamptz
    );

    create unique index if not exists auth_password_reset_tokens_hash_idx
      on lingbase_control.auth_password_reset_tokens (token_hash);

    create table if not exists lingbase_control.auth_email_verification_tokens (
      id text primary key,
      project_id text not null references lingbase_control.projects(id) on delete cascade,
      user_id text not null references lingbase_control.auth_users(id) on delete cascade,
      token_hash text not null,
      created_at timestamptz not null default now(),
      expires_at timestamptz not null,
      used_at timestamptz
    );

    create unique index if not exists auth_email_verification_tokens_hash_idx
      on lingbase_control.auth_email_verification_tokens (token_hash);

    create table if not exists lingbase_control.storage_buckets (
      id text primary key,
      project_id text not null references lingbase_control.projects(id) on delete cascade,
      name text not null,
      visibility text not null default 'private',
      provider text not null default 'minio',
      created_at timestamptz not null default now(),
      unique (project_id, name)
    );

    create table if not exists lingbase_control.storage_objects (
      id text primary key,
      project_id text not null references lingbase_control.projects(id) on delete cascade,
      bucket_id text not null references lingbase_control.storage_buckets(id) on delete cascade,
      path text not null,
      size_bytes bigint not null default 0,
      content_type text,
      public_url text,
      created_at timestamptz not null default now(),
      unique (bucket_id, path)
    );
  `);
}
