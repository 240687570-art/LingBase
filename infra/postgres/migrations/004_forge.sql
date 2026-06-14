-- LingBase Migration 004: Forge/Codex run history tables

create table if not exists lingbase_control.forge_runs (
  id text primary key,
  project_id text references lingbase_control.projects(id) on delete cascade,
  objective text not null,
  repository_kind text not null,
  table_name text not null,
  capabilities jsonb not null default '[]'::jsonb,
  patch_count integer not null default 0,
  verification_count integer not null default 0,
  repair_status text not null default 'manual',
  run_payload jsonb,
  created_at timestamptz not null default now()
);

create table if not exists lingbase_control.forge_sandbox_runs (
  id text primary key,
  forge_run_id text not null references lingbase_control.forge_runs(id) on delete cascade,
  status text not null,
  patch_status text not null,
  command_status text not null,
  run_payload jsonb,
  created_at timestamptz not null default now()
);

create table if not exists lingbase_control.forge_sandbox_apply_runs (
  id text primary key,
  forge_run_id text not null references lingbase_control.forge_runs(id) on delete cascade,
  sandbox_run_id text not null references lingbase_control.forge_sandbox_runs(id) on delete cascade,
  status text not null,
  actor_type text,
  actor_id text,
  actor_email text,
  run_payload jsonb,
  created_at timestamptz not null default now()
);
