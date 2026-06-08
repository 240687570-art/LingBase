# LingBase 快速部署脚本（使用scp）
# 适用于Windows PowerShell环境

$ErrorActionPreference = "Stop"

# ==================== 配置 ====================
$ServerIP = "123.57.62.22"
$ServerUser = "root"
$RemotePath = "/opt/lingbase"
$LocalProjectPath = Split-Path -Parent $PSScriptRoot
$SSHKey = "$env:USERPROFILE\.ssh\lingbase_codex_deploy_rsa"

Write-Host "=========================================" -ForegroundColor Cyan
Write-Host "LingBase 快速部署脚本 (scp版本)" -ForegroundColor Cyan
Write-Host "=========================================" -ForegroundColor Cyan
Write-Host "服务器: ${ServerUser}@${ServerIP}"
Write-Host "远程路径: ${RemotePath}"
Write-Host "本地项目: ${LocalProjectPath}"
Write-Host "=========================================" -ForegroundColor Cyan

# ==================== 步骤 1: 本地构建 ====================
Write-Host ""
Write-Host "[1/5] 本地构建..." -ForegroundColor Yellow

Set-Location $LocalProjectPath

Write-Host "  → 构建 API..." -ForegroundColor Gray
npm run build --workspace @lingbase/api

Write-Host "  → 构建 Dashboard..." -ForegroundColor Gray
npm run build --workspace @lingbase/dashboard

Write-Host "  ✅ 本地构建完成" -ForegroundColor Green

# ==================== 步骤 2: 上传代码 ====================
Write-Host ""
Write-Host "[2/5] 上传代码到服务器..." -ForegroundColor Yellow

Write-Host "  → 上传 apps/api..." -ForegroundColor Gray
scp -i $SSHKey -r "${LocalProjectPath}\apps\api\*" "${ServerUser}@${ServerIP}:${RemotePath}/apps/api/"

Write-Host "  → 上传 apps/dashboard..." -ForegroundColor Gray
scp -i $SSHKey -r "${LocalProjectPath}\apps\dashboard\*" "${ServerUser}@${ServerIP}:${RemotePath}/apps/dashboard/"

Write-Host "  → 上传 packages..." -ForegroundColor Gray
scp -i $SSHKey -r "${LocalProjectPath}\packages\*" "${ServerUser}@${ServerIP}:${RemotePath}/packages/"

Write-Host "  → 上传 infra/postgres..." -ForegroundColor Gray
scp -i $SSHKey -r "${LocalProjectPath}\infra\postgres\*" "${ServerUser}@${ServerIP}:${RemotePath}/infra/postgres/"

Write-Host "  ✅ 代码上传完成" -ForegroundColor Green

# ==================== 步骤 3: 数据库迁移 ====================
Write-Host ""
Write-Host "[3/5] 执行数据库迁移..." -ForegroundColor Yellow

ssh -i $SSHKey "${ServerUser}@${ServerIP}" "bash -s" @'
cd /opt/lingbase

echo "  → 连接到PostgreSQL并执行迁移..."
docker exec lingbase-postgres psql -U postgres -d lingbase << 'PSQL'
  \i /workspace/lingbase/infra/postgres/migrations/005_team_management.sql
  
  SELECT count(*) as team_members_count FROM lingbase_control.team_members;
  SELECT count(*) as team_invitations_count FROM lingbase_control.team_invitations;
PSQL

echo "  ✅ 数据库迁移完成"
'@

# ==================== 步骤 4: 重建Docker ====================
Write-Host ""
Write-Host "[4/5] 重建Docker容器..." -ForegroundColor Yellow

ssh -i $SSHKey "${ServerUser}@${ServerIP}" "bash -s" @'
cd /opt/lingbase

echo "  → 停止现有服务..."
docker compose --env-file infra/production/.env.production -f infra/production/docker-compose.yml down

echo "  → 构建并启动新服务..."
docker compose --env-file infra/production/.env.production -f infra/production/docker-compose.yml up -d --build

echo "  → 等待服务启动..."
sleep 10

echo "  ✅ Docker容器重建完成"
'@

# ==================== 步骤 5: 健康检查 ====================
Write-Host ""
Write-Host "[5/5] 健康检查..." -ForegroundColor Yellow

ssh -i $SSHKey "${ServerUser}@${ServerIP}" "bash -s" @'
cd /opt/lingbase

echo "  → 容器状态:"
docker compose --env-file infra/production/.env.production -f infra/production/docker-compose.yml ps

echo ""
echo "  → API健康检查:"
curl -s -o /dev/null -w "    HTTP状态码: %{http_code}\n" http://127.0.0.1/api/health

echo "  ✅ 健康检查完成"
'@

# ==================== 完成 ====================
Write-Host ""
Write-Host "=========================================" -ForegroundColor Cyan
Write-Host "🎉 部署完成！" -ForegroundColor Green
Write-Host "=========================================" -ForegroundColor Cyan
Write-Host ""
Write-Host "下一步操作：" -ForegroundColor Yellow
Write-Host "  1. 访问 Dashboard: https://${ServerIP}" -ForegroundColor Gray
Write-Host "  2. 选择项目，点击团队导航" -ForegroundColor Gray
Write-Host "  3. 测试邀请成员功能" -ForegroundColor Gray
Write-Host ""
Write-Host "=========================================" -ForegroundColor Cyan
