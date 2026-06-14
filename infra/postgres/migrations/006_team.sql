-- LingBase Migration 006: Team members and invitations

create table if not exists lingbase_control.team_members (
  id text primary key,
  project_id text not null references lingbase_control.projects(id) on delete cascade,
  account_id text not null references lingbase_control.platform_accounts(id) on delete cascade,
  email text not null,
  role text not null,
  status text not null,
  invited_by text,
  joined_at timestamptz,
  invited_at timestamptz not null default now(),
  last_active_at timestamptz
);

create table if not exists lingbase_control.team_invitations (
  id text primary key,
  project_id text not null references lingbase_control.projects(id) on delete cascade,
  email text not null,
  role text not null,
  status text not null,
  invited_by text not null,
  invited_at timestamptz not null default now(),
  expires_at timestamptz not null,
  accepted_at timestamptz,
  token text not null
);

create index if not exists team_members_project_account_idx
  on lingbase_control.team_members (project_id, account_id);
