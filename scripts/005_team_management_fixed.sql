-- 005_team_management.sql (修正版)
-- 创建团队管理相关的表

BEGIN;

-- 创建 team_members 表
CREATE TABLE IF NOT EXISTS lingbase_control.team_members (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  project_id TEXT NOT NULL REFERENCES lingbase_control.projects(id) ON DELETE CASCADE,
  account_id TEXT NOT NULL,
  email TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('owner', 'admin', 'developer', 'viewer')),
  status TEXT NOT NULL CHECK (status IN ('active', 'inactive', 'invited')),
  invited_by TEXT,
  joined_at TIMESTAMP WITH TIME ZONE,
  invited_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  last_active_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(project_id, account_id)
);

-- 创建索引
CREATE INDEX IF NOT EXISTS idx_team_members_project_id ON lingbase_control.team_members(project_id);
CREATE INDEX IF NOT EXISTS idx_team_members_account_id ON lingbase_control.team_members(account_id);
CREATE INDEX IF NOT EXISTS idx_team_members_email ON lingbase_control.team_members(email);

-- 添加注释
COMMENT ON TABLE lingbase_control.team_members IS 'Project team members';
COMMENT ON COLUMN lingbase_control.team_members.role IS 'owner | admin | developer | viewer';
COMMENT ON COLUMN lingbase_control.team_members.status IS 'active | inactive | invited';

-- 创建 team_invitations 表
CREATE TABLE IF NOT EXISTS lingbase_control.team_invitations (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  project_id TEXT NOT NULL REFERENCES lingbase_control.projects(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('owner', 'admin', 'developer', 'viewer')),
  status TEXT NOT NULL CHECK (status IN ('pending', 'accepted', 'expired', 'cancelled')),
  invited_by TEXT NOT NULL,
  invited_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
  accepted_at TIMESTAMP WITH TIME ZONE,
  token TEXT NOT NULL UNIQUE DEFAULT gen_random_uuid()::text,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- 创建索引
CREATE INDEX IF NOT EXISTS idx_team_invitations_project_id ON lingbase_control.team_invitations(project_id);
CREATE INDEX IF NOT EXISTS idx_team_invitations_token ON lingbase_control.team_invitations(token);
CREATE INDEX IF NOT EXISTS idx_team_invitations_status ON lingbase_control.team_invitations(status);

-- 添加注释
COMMENT ON TABLE lingbase_control.team_invitations IS 'Team member invitations';
COMMENT ON COLUMN lingbase_control.team_invitations.status IS 'pending | accepted | expired | cancelled';

-- 创建更新时间戳触发器
CREATE OR REPLACE FUNCTION lingbase_control.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_team_members_updated_at
  BEFORE UPDATE ON lingbase_control.team_members
  FOR EACH ROW
  EXECUTE FUNCTION lingbase_control.update_updated_at_column();

CREATE TRIGGER update_team_invitations_updated_at
  BEFORE UPDATE ON lingbase_control.team_invitations
  FOR EACH ROW
  EXECUTE FUNCTION lingbase_control.update_updated_at_column();

COMMIT;

-- 验证
SELECT 'team_members' as table_name, count(*) as row_count FROM lingbase_control.team_members
UNION ALL
SELECT 'team_invitations' as table_name, count(*) as row_count FROM lingbase_control.team_invitations;
