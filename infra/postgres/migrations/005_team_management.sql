-- Team Management Tables
-- Created: 2026-06-08

-- Team Members Table
CREATE TABLE IF NOT EXISTS lingbase_control.team_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES lingbase_control.projects(id) ON DELETE CASCADE,
  account_id UUID NOT NULL,
  email TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('owner', 'admin', 'developer', 'viewer')),
  status TEXT NOT NULL CHECK (status IN ('active', 'inactive', 'invited')),
  invited_by UUID,
  joined_at TIMESTAMP WITH TIME ZONE,
  invited_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  last_active_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(project_id, account_id)
);

-- Indexes for team_members
CREATE INDEX IF NOT EXISTS idx_team_members_project_id ON lingbase_control.team_members(project_id);
CREATE INDEX IF NOT EXISTS idx_team_members_account_id ON lingbase_control.team_members(account_id);
CREATE INDEX IF NOT EXISTS idx_team_members_email ON lingbase_control.team_members(email);

-- Team Invitations Table
CREATE TABLE IF NOT EXISTS lingbase_control.team_invitations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES lingbase_control.projects(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('owner', 'admin', 'developer', 'viewer')),
  status TEXT NOT NULL CHECK (status IN ('pending', 'accepted', 'expired', 'cancelled')),
  invited_by UUID NOT NULL,
  invited_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
  accepted_at TIMESTAMP WITH TIME ZONE,
  token UUID NOT NULL UNIQUE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Indexes for team_invitations
CREATE INDEX IF NOT EXISTS idx_team_invitations_project_id ON lingbase_control.team_invitations(project_id);
CREATE INDEX IF NOT EXISTS idx_team_invitations_email ON lingbase_control.team_invitations(email);
CREATE INDEX IF NOT EXISTS idx_team_invitations_token ON lingbase_control.team_invitations(token);
CREATE INDEX IF NOT EXISTS idx_team_invitations_status ON lingbase_control.team_invitations(status);

-- Add trigger to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_team_members_updated_at
  BEFORE UPDATE ON lingbase_control.team_members
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_team_invitations_updated_at
  BEFORE UPDATE ON lingbase_control.team_invitations
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

-- Comments
COMMENT ON TABLE lingbase_control.team_members IS 'Project team members and their roles';
COMMENT ON TABLE lingbase_control.team_invitations IS 'Pending team member invitations';

COMMENT ON COLUMN lingbase_control.team_members.role IS 'Member role: owner, admin, developer, viewer';
COMMENT ON COLUMN lingbase_control.team_members.status IS 'Member status: active, inactive, invited';

COMMENT ON COLUMN lingbase_control.team_invitations.status IS 'Invitation status: pending, accepted, expired, cancelled';
COMMENT ON COLUMN lingbase_control.team_invitations.token IS 'Unique invitation token for acceptance link';
