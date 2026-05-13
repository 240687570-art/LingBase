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
      revoked_at timestamptz
    );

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
      last_sign_in_at timestamptz
    );

    create unique index if not exists auth_users_project_email_idx
      on lingbase_control.auth_users (project_id, lower(email));
  `);
}
