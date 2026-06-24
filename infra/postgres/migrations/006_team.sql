-- LingBase Migration 006: Team members and invitations

create table if not exists lingbase_control.team_members (
  id text primary key,
  project_id text not null references lingbase_control.projects(id) on delete cascade,
  account_id text not null references lingbase_control.platform_accounts(id) on delete cascade,
  email text not null,
  role text not null check (role in ('owner', 'admin', 'developer', 'viewer')),
  status text not null check (status in ('active', 'inactive', 'invited')),
  invited_by text,
  joined_at timestamptz,
  invited_at timestamptz not null default now(),
  last_active_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (project_id, account_id)
);

create table if not exists lingbase_control.team_invitations (
  id text primary key,
  project_id text not null references lingbase_control.projects(id) on delete cascade,
  email text not null,
  role text not null check (role in ('owner', 'admin', 'developer', 'viewer')),
  status text not null check (status in ('pending', 'accepted', 'expired', 'cancelled')),
  invited_by text not null,
  invited_at timestamptz not null default now(),
  expires_at timestamptz not null,
  accepted_at timestamptz,
  token text not null unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Indexes for team_members
create index if not exists team_members_project_account_idx
  on lingbase_control.team_members (project_id, account_id);
create index if not exists idx_team_members_email
  on lingbase_control.team_members (email);

-- Indexes for team_invitations
create index if not exists idx_team_invitations_project_id
  on lingbase_control.team_invitations (project_id);
create index if not exists idx_team_invitations_email
  on lingbase_control.team_invitations (email);
create index if not exists idx_team_invitations_token
  on lingbase_control.team_invitations (token);
create index if not exists idx_team_invitations_status
  on lingbase_control.team_invitations (status);

-- Updated-at triggers
create or replace function lingbase_control.update_updated_at_column()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

create trigger update_team_members_updated_at
  before update on lingbase_control.team_members
  for each row execute function lingbase_control.update_updated_at_column();

create trigger update_team_invitations_updated_at
  before update on lingbase_control.team_invitations
  for each row execute function lingbase_control.update_updated_at_column();

-- Comments
comment on table lingbase_control.team_members is 'Project team members and their roles';
comment on table lingbase_control.team_invitations is 'Pending team member invitations';
comment on column lingbase_control.team_members.role is 'owner | admin | developer | viewer';
comment on column lingbase_control.team_members.status is 'active | inactive | invited';
comment on column lingbase_control.team_invitations.status is 'pending | accepted | expired | cancelled';
comment on column lingbase_control.team_invitations.token is 'Unique invitation token for acceptance link';
