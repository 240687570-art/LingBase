#!/bin/bash
# LingBase 服务器端部署脚本
# 在服务器上直接执行

set -e

echo "========================================="
echo "LingBase 服务器端部署"
echo "========================================="

cd /opt/lingbase

# 步骤1: 备份当前状态
echo ""
echo "[1/5] 备份当前状态..."
if [ -d "backup" ]; then
  rm -rf backup
fi
mkdir -p backup
cp -r apps/api/dist backup/api-dist-$(date +%Y%m%d-%H%M%S) 2>/dev/null || true
echo "  ✅ 备份完成"

# 步骤2: 更新代码（通过手动创建文件）
echo ""
echo "[2/5] 更新代码..."
echo "  注意: 请确保 teams.ts 已手动上传到 apps/api/src/"
if [ -f "apps/api/src/teams.ts" ]; then
  echo "  ✅ teams.ts 存在"
else
  echo "  ⚠️  teams.ts 不存在，需要手动上传"
fi

# 步骤3: 执行数据库迁移
echo ""
echo "[3/5] 执行数据库迁移（团队协作功能）..."
docker exec lingbase-postgres psql -U postgres -d lingbase << 'PSQL'
-- 检查表是否已存在
SELECT EXISTS (
  SELECT FROM information_schema.tables 
  WHERE table_schema = 'lingbase_control' 
  AND table_name = 'team_members'
) as team_members_exists;

-- 如果表不存在则创建
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT FROM information_schema.tables 
    WHERE table_schema = 'lingbase_control' 
    AND table_name = 'team_members'
  ) THEN
    -- 创建 team_members 表
    CREATE TABLE lingbase_control.team_members (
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

    -- 创建索引
    CREATE INDEX idx_team_members_project_id ON lingbase_control.team_members(project_id);
    CREATE INDEX idx_team_members_account_id ON lingbase_control.team_members(account_id);
    CREATE INDEX idx_team_members_email ON lingbase_control.team_members(email);

    -- 添加注释
    COMMENT ON TABLE lingbase_control.team_members IS 'Project team members';
    COMMENT ON COLUMN lingbase_control.team_members.role IS 'owner | admin | developer | viewer';
    COMMENT ON COLUMN lingbase_control.team_members.status IS 'active | inactive | invited';
  END IF;
END $$;

-- 创建 team_invitations 表
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT FROM information_schema.tables 
    WHERE table_schema = 'lingbase_control' 
    AND table_name = 'team_invitations'
  ) THEN
    CREATE TABLE lingbase_control.team_invitations (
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

    CREATE INDEX idx_team_invitations_project_id ON lingbase_control.team_invitations(project_id);
    CREATE INDEX idx_team_invitations_token ON lingbase_control.team_invitations(token);
    CREATE INDEX idx_team_invitations_status ON lingbase_control.team_invitations(status);

    COMMENT ON TABLE lingbase_control.team_invitations IS 'Team member invitations';
    COMMENT ON COLUMN lingbase_control.team_invitations.status IS 'pending | accepted | expired | cancelled';
  END IF;
END $$;

-- 验证
SELECT 'team_members' as table_name, count(*) as row_count FROM lingbase_control.team_members
UNION ALL
SELECT 'team_invitations' as table_name, count(*) as row_count FROM lingbase_control.team_invitations;
PSQL

echo "  ✅ 数据库迁移完成"

# 步骤4: 重新构建并启动服务
echo ""
echo "[4/5] 重新构建并启动服务..."
docker compose --env-file infra/production/.env.production -f infra/production/docker-compose.yml down

echo "  构建新镜像..."
docker compose --env-file infra/production/.env.production -f infra/production/docker-compose.yml up -d --build

echo "  等待服务启动..."
sleep 10

echo "  ✅ Docker容器重建完成"

# 步骤5: 健康检查
echo ""
echo "[5/5] 健康检查..."
echo ""
echo "容器状态:"
docker compose --env-file infra/production/.env.production -f infra/production/docker-compose.yml ps

echo ""
echo "API健康检查:"
curl -s -o /dev/null -w "  HTTP状态码: %{http_code}\n" http://127.0.0.1/api/health

echo ""
echo "运行时状态:"
curl -s http://127.0.0.1/api/v0/runtime/status | head -5

echo ""
echo "========================================="
echo "✅ 部署完成！"
echo "========================================="
echo ""
echo "下一步操作："
echo "  1. 访问 Dashboard"
echo "  2. 选择项目，点击团队导航"
echo "  3. 测试邀请成员功能"
echo "========================================="
