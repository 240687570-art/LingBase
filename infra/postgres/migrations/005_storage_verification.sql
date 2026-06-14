-- LingBase Migration 005: Storage buckets/objects, password/email/phone verification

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

create table if not exists lingbase_control.auth_password_reset_tokens (
  id text primary key,
  project_id text not null references lingbase_control.projects(id) on delete cascade,
  user_id text not null references lingbase_control.auth_users(id) on delete cascade,
  token_hash text not null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  used_at timestamptz
);

create table if not exists lingbase_control.auth_email_verification_tokens (
  id text primary key,
  project_id text not null references lingbase_control.projects(id) on delete cascade,
  user_id text not null references lingbase_control.auth_users(id) on delete cascade,
  token_hash text not null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  used_at timestamptz
);

create table if not exists lingbase_control.auth_phone_verification_codes (
  id text primary key,
  project_id text not null references lingbase_control.projects(id) on delete cascade,
  phone_number text not null,
  code_hash text not null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  used_at timestamptz
);
