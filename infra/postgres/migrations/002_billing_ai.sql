-- LingBase Migration 002: Billing, AI relay, and pilot lead tables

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
