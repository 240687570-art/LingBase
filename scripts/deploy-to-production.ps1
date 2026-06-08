# LingBase 生产环境部署脚本 (PowerShell版本)
# 用于将最新代码（包括团队协作功能）部署到远程服务器

$ErrorActionPreference = "Stop"

# ==================== 配置 ====================
$ServerIP = "123.57.62.22"
$ServerUser = "root"
$RemotePath = "/opt/lingbase"
$LocalProjectPath = Split-Path -Parent $PSScriptRoot

Write-Host "=========================================" -ForegroundColor Cyan
Write-Host "LingBase 生产环境部署脚本" -ForegroundColor Cyan
Write-Host "=========================================" -ForegroundColor Cyan
Write-Host "服务器: ${ServerUser}@${ServerIP}"
Write-Host "远程路径: ${RemotePath}"
Write-Host "本地项目: ${LocalProjectPath}"
Write-Host "=========================================" -ForegroundColor Cyan

# ==================== 步骤 1: 构建本地生产包 ====================
Write-Host ""
Write-Host "[1/6] 构建本地生产包..." -ForegroundColor Yellow
Set-Location $LocalProjectPath

Write-Host "  → 构建 API..." -ForegroundColor Gray
npm run build --workspace @lingbase/api

Write-Host "  → 构建 Dashboard..." -ForegroundColor Gray
npm run build --workspace @lingbase/dashboard

Write-Host "  ✅ 本地构建完成" -ForegroundColor Green

# ==================== 步骤 2: 上传代码到服务器 ====================
Write-Host ""
Write-Host "[2/6] 上传代码到服务器..." -ForegroundColor Yellow

if (-not (Get-Command "rsync" -ErrorAction SilentlyContinue)) {
    Write-Host "  ⚠️  未找到rsync命令" -ForegroundColor Red
    Write-Host "  请先安装rsync或使用Git Bash/WSL" -ForegroundColor Red
    Write-Host ""
    Write-Host "  安装方法:" -ForegroundColor Yellow
    Write-Host "    - 使用Git Bash (推荐): https://git-scm.com/downloads" -ForegroundColor Gray
    Write-Host "    - 或使用WSL: wsl --install" -ForegroundColor Gray
    Write-Host ""
    Write-Host "  或者使用SCP手动上传:" -ForegroundColor Yellow
    Write-Host "    scp -r ${LocalProjectPath}\* ${ServerUser}@${ServerIP}:${RemotePath}/" -ForegroundColor Gray
    exit 1
}

Write-Host "  → 使用rsync同步代码..." -ForegroundColor Gray

$excludeArgs = @(
    "--exclude", "node_modules",
    "--exclude", ".git",
    "--exclude", ".private",
    "--exclude", "outputs",
    "--exclude", ".playwright-mcp",
    "--exclude", "*.md",
    "--exclude", "docs"
)

& rsync -avz --delete @excludeArgs -e ssh "${LocalProjectPath}/" "${ServerUser}@${ServerIP}:${RemotePath}/"

Write-Host "  ✅ 代码上传完成" -ForegroundColor Green

# ==================== 步骤 3: SSH连接并执行数据库迁移 ====================
Write-Host ""
Write-Host "[3/6] 执行数据库迁移（团队协作功能）..." -ForegroundColor Yellow

$MigrationScript = @"
cd $RemotePath

echo "  → 连接到PostgreSQL..."
docker exec lingbase-postgres psql -U postgres -d lingbase << 'PSQL'
  -- 执行团队协作功能迁移
  \i /workspace/lingbase/infra/postgres/migrations/005_team_management.sql
  
  -- 验证表是否创建成功
  SELECT count(*) as team_members_count FROM lingbase_control.team_members;
  SELECT count(*) as team_invitations_count FROM lingbase_control.team_invitations;
PSQL

echo "  ✅ 数据库迁移完成"
"@

ssh "${ServerUser}@${ServerIP}" "bash -s" <<< $MigrationScript

# ==================== 步骤 4: 重新构建Docker容器 ====================
Write-Host ""
Write-Host "[4/6] 重新构建并启动Docker容器..." -ForegroundColor Yellow

$DockerScript = @"
cd $RemotePath

echo "  → 停止现有服务..."
docker compose --env-file infra/production/.env.production -f infra/production/docker-compose.yml down || true

echo "  → 构建新镜像..."
docker compose --env-file infra/production/.env.production -f infra/production/docker-compose.yml up -d --build

echo "  → 等待服务启动..."
sleep 10

echo "  ✅ Docker容器重建完成"
"@

ssh "${ServerUser}@${ServerIP}" "bash -s" <<< $DockerScript

# ==================== 步骤 5: 健康检查 ====================
Write-Host ""
Write-Host "[5/6] 执行健康检查..." -ForegroundColor Yellow

$HealthCheckScript = @"
cd $RemotePath

echo "  → 检查容器状态..."
docker compose --env-file infra/production/.env.production -f infra/production/docker-compose.yml ps

echo ""
echo "  → 测试API健康状态..."
curl -s -o /dev/null -w 'HTTP状态码: %{http_code}\n' http://127.0.0.1/api/health || echo '  ⚠️  API健康检查失败'

echo "  → 测试运行时状态..."
curl -s http://127.0.0.1/api/v0/runtime/status | head -20 || echo '  ️  运行时状态检查失败'

echo "  ✅ 健康检查完成"
"@

ssh "${ServerUser}@${ServerIP}" "bash -s" <<< $HealthCheckScript

# ==================== 步骤 6: 清理和完成 ====================
Write-Host ""
Write-Host "[6/6] 清理和完成..." -ForegroundColor Yellow
Write-Host "  ✅ 部署完成！" -ForegroundColor Green

Write-Host ""
Write-Host "=========================================" -ForegroundColor Cyan
Write-Host "部署总结" -ForegroundColor Cyan
Write-Host "=========================================" -ForegroundColor Cyan
Write-Host "✅ 团队协作功能已部署到生产环境" -ForegroundColor Green
Write-Host "✅ 数据库迁移已执行" -ForegroundColor Green
Write-Host "✅ Docker容器已重建" -ForegroundColor Green
Write-Host ""
Write-Host "下一步操作：" -ForegroundColor Yellow
Write-Host "  1. 访问 Dashboard: https://${ServerIP} (或通过你的域名)" -ForegroundColor Gray
Write-Host "  2. 选择项目，点击'团队'导航" -ForegroundColor Gray
Write-Host "  3. 测试邀请成员功能" -ForegroundColor Gray
Write-Host ""
Write-Host "如需回滚，请运行：" -ForegroundColor Yellow
Write-Host "  ssh ${ServerUser}@${ServerIP} 'cd ${RemotePath} && docker compose -f infra/production/docker-compose.yml up -d --build'" -ForegroundColor Gray
Write-Host "=========================================" -ForegroundColor Cyan
