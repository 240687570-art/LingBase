#!/bin/bash
# LingBase 生产环境部署脚本
# 用于将最新代码（包括团队协作功能）部署到远程服务器

set -e

# ==================== 配置 ====================
SERVER_IP="123.57.62.22"
SERVER_USER="root"
REMOTE_PATH="/opt/lingbase"
LOCAL_PROJECT_PATH="$(cd "$(dirname "$0")/.." && pwd)"

echo "========================================="
echo "LingBase 生产环境部署脚本"
echo "========================================="
echo "服务器: ${SERVER_USER}@${SERVER_IP}"
echo "远程路径: ${REMOTE_PATH}"
echo "本地项目: ${LOCAL_PROJECT_PATH}"
echo "========================================="

# ==================== 步骤 1: 构建本地生产包 ====================
echo ""
echo "[1/6] 构建本地生产包..."
cd "$LOCAL_PROJECT_PATH"

# 构建API和Dashboard
echo "  → 构建 API..."
npm run build --workspace @lingbase/api

echo "  → 构建 Dashboard..."
npm run build --workspace @lingbase/dashboard

echo "  ✅ 本地构建完成"

# ==================== 步骤 2: 上传代码到服务器 ====================
echo ""
echo "[2/6] 上传代码到服务器..."
echo "  → 使用rsync同步代码..."

rsync -avz --delete \
  --exclude 'node_modules' \
  --exclude '.git' \
  --exclude '.private' \
  --exclude 'outputs' \
  --exclude '.playwright-mcp' \
  --exclude '*.md' \
  --exclude 'docs' \
  -e ssh \
  "$LOCAL_PROJECT_PATH/" \
  "${SERVER_USER}@${SERVER_IP}:${REMOTE_PATH}/"

echo "  ✅ 代码上传完成"

# ==================== 步骤 3: SSH连接并执行数据库迁移 ====================
echo ""
echo "[3/6] 执行数据库迁移（团队协作功能）..."

ssh "${SERVER_USER}@${SERVER_IP}" "bash -s" << 'EOF'
  cd /opt/lingbase
  
  echo "  → 连接到PostgreSQL..."
  docker exec lingbase-postgres psql -U postgres -d lingbase << 'PSQL'
    -- 执行团队协作功能迁移
    \i /workspace/lingbase/infra/postgres/migrations/005_team_management.sql
    
    -- 验证表是否创建成功
    SELECT count(*) as team_members_count FROM lingbase_control.team_members;
    SELECT count(*) as team_invitations_count FROM lingbase_control.team_invitations;
PSQL
  
  echo "  ✅ 数据库迁移完成"
EOF

# ==================== 步骤 4: 重新构建Docker容器 ====================
echo ""
echo "[4/6] 重新构建并启动Docker容器..."

ssh "${SERVER_USER}@${SERVER_IP}" "bash -s" << 'EOF'
  cd /opt/lingbase
  
  echo "  → 停止现有服务..."
  docker compose --env-file infra/production/.env.production -f infra/production/docker-compose.yml down || true
  
  echo "  → 构建新镜像..."
  docker compose --env-file infra/production/.env.production -f infra/production/docker-compose.yml up -d --build
  
  echo "  → 等待服务启动..."
  sleep 10
  
  echo "  ✅ Docker容器重建完成"
EOF

# ==================== 步骤 5: 健康检查 ====================
echo ""
echo "[5/6] 执行健康检查..."

ssh "${SERVER_USER}@${SERVER_IP}" "bash -s" << 'EOF'
  cd /opt/lingbase
  
  echo "  → 检查容器状态..."
  docker compose --env-file infra/production/.env.production -f infra/production/docker-compose.yml ps
  
  echo ""
  echo "  → 测试API健康状态..."
  curl -s -o /dev/null -w "HTTP状态码: %{http_code}\n" http://127.0.0.1/api/health || echo "  ⚠️  API健康检查失败"
  
  echo "  → 测试运行时状态..."
  curl -s http://127.0.0.1/api/v0/runtime/status | head -20 || echo "  ⚠️  运行时状态检查失败"
  
  echo "  ✅ 健康检查完成"
EOF

# ==================== 步骤 6: 清理和完成 ====================
echo ""
echo "[6/6] 清理和完成..."
echo "  ✅ 部署完成！"

echo ""
echo "========================================="
echo "部署总结"
echo "========================================="
echo "✅ 团队协作功能已部署到生产环境"
echo "✅ 数据库迁移已执行"
echo "✅ Docker容器已重建"
echo ""
echo "下一步操作："
echo "  1. 访问 Dashboard: https://${SERVER_IP} (或通过你的域名)"
echo "  2. 选择项目，点击'团队'导航"
echo "  3. 测试邀请成员功能"
echo ""
echo "如需回滚，请运行："
echo "  ssh ${SERVER_USER}@${SERVER_IP} 'cd ${REMOTE_PATH} && git reset --hard HEAD~1 && docker compose -f infra/production/docker-compose.yml up -d --build'"
echo "========================================="
