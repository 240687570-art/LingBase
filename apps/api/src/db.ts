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

    alter table lingbase_control.projects
      add column if not exists owner_account_id text;

    alter table lingbase_control.projects
      drop constraint if exists projects_owner_account_id_fkey;

    alter table lingbase_control.projects
      add constraint projects_owner_account_id_fkey
      foreign key (owner_account_id) references lingbase_control.platform_accounts(id) on delete set null;

    create index if not exists projects_owner_account_idx
      on lingbase_control.projects (owner_account_id, created_at desc);

    create table if not exists lingbase_control.billing_orders (
      id text primary key,
      account_id text not null references lingbase_control.platform_accounts(id) on delete cascade,
      package_id text not null,
      provider text not null,
      out_trade_no text not null unique,
      amount_cents integer not null,
      currency text not null default 'CNY',
      status text not null default 'pending',
      payment_url text,
      code_url text,
      provider_trade_no text,
      paid_at timestamptz,
      created_at timestamptz not null default now(),
      updated_at timestamptz not null default now()
    );

    create index if not exists billing_orders_account_created_idx
      on lingbase_control.billing_orders (account_id, created_at desc);

    create table if not exists lingbase_control.pilot_leads (
      id text primary key,
      name text,
      company text,
      contact text not null,
      project_type text not null,
      current_stage text not null,
      main_pain text not null,
      source_path text,
      status text not null default 'new',
      score integer,
      notes text,
      created_at timestamptz not null default now(),
      updated_at timestamptz not null default now()
    );

    create index if not exists pilot_leads_created_idx
      on lingbase_control.pilot_leads (created_at desc);

    create index if not exists pilot_leads_status_created_idx
      on lingbase_control.pilot_leads (status, created_at desc);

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

    create table if not exists lingbase_control.ai_relay_requests (
      id text primary key,
      project_id text not null references lingbase_control.projects(id) on delete cascade,
      account_id text references lingbase_control.platform_accounts(id) on delete set null,
      provider text not null,
      model text,
      status text not null,
      upstream_status integer,
      prompt_tokens_estimate integer not null default 0,
      completion_tokens_estimate integer not null default 0,
      total_tokens_estimate integer not null default 0,
      latency_ms integer not null default 0,
      error_code text,
      created_at timestamptz not null default now()
    );

    create index if not exists ai_relay_requests_project_created_idx
      on lingbase_control.ai_relay_requests (project_id, created_at desc);

    create index if not exists ai_relay_requests_account_created_idx
      on lingbase_control.ai_relay_requests (account_id, created_at desc);

    create table if not exists lingbase_control.codex_runs (
      id text primary key,
      project_id text,
      objective text not null,
      repository_kind text not null,
      table_name text not null,
      capabilities text[] not null default array[]::text[],
      patch_count integer not null default 0,
      verification_count integer not null default 0,
      repair_status text not null default 'manual',
      run_payload jsonb not null,
      created_at timestamptz not null default now()
    );

    create index if not exists codex_runs_created_idx
      on lingbase_control.codex_runs (created_at desc);

    create index if not exists codex_runs_project_created_idx
      on lingbase_control.codex_runs (project_id, created_at desc);

    create table if not exists lingbase_control.codex_sandbox_runs (
      id text primary key,
      codex_run_id text not null references lingbase_control.codex_runs(id) on delete cascade,
      status text not null,
      patch_status text not null,
      command_status text not null,
      run_payload jsonb not null,
      created_at timestamptz not null default now()
    );

    create index if not exists codex_sandbox_runs_codex_run_created_idx
      on lingbase_control.codex_sandbox_runs (codex_run_id, created_at desc);

    create table if not exists lingbase_control.codex_sandbox_apply_runs (
      id text primary key,
      codex_run_id text not null references lingbase_control.codex_runs(id) on delete cascade,
      sandbox_run_id text not null references lingbase_control.codex_sandbox_runs(id) on delete cascade,
      status text not null,
      actor_type text,
      actor_id text,
      actor_email text,
      run_payload jsonb not null,
      created_at timestamptz not null default now()
    );

    create index if not exists codex_sandbox_apply_runs_sandbox_created_idx
      on lingbase_control.codex_sandbox_apply_runs (codex_run_id, sandbox_run_id, created_at desc);

    create index if not exists codex_sandbox_apply_runs_status_created_idx
      on lingbase_control.codex_sandbox_apply_runs (status, created_at desc);

    create table if not exists lingbase_control.auth_users (
      id text primary key,
      project_id text not null references lingbase_control.projects(id) on delete cascade,
      email text not null,
      password_hash text not null,
      status text not null default 'active',
      created_at timestamptz not null default now(),
      last_sign_in_at timestamptz,
      email_verified_at timestamptz,
      phone_number text,
      phone_verified_at timestamptz
    );

    alter table lingbase_control.auth_users
      add column if not exists email_verified_at timestamptz;

    alter table lingbase_control.auth_users
      add column if not exists phone_number text;

    alter table lingbase_control.auth_users
      add column if not exists phone_verified_at timestamptz;

    create unique index if not exists auth_users_project_email_idx
      on lingbase_control.auth_users (project_id, lower(email));

    create unique index if not exists auth_users_project_phone_idx
      on lingbase_control.auth_users (project_id, phone_number)
      where phone_number is not null;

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

    create table if not exists lingbase_control.auth_phone_verification_codes (
      id text primary key,
      project_id text not null references lingbase_control.projects(id) on delete cascade,
      phone_number text not null,
      code_hash text not null,
      created_at timestamptz not null default now(),
      expires_at timestamptz not null,
      used_at timestamptz
    );

    create unique index if not exists auth_phone_verification_codes_hash_idx
      on lingbase_control.auth_phone_verification_codes (code_hash);

    create index if not exists auth_phone_verification_codes_project_phone_idx
      on lingbase_control.auth_phone_verification_codes (project_id, phone_number, created_at desc);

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
