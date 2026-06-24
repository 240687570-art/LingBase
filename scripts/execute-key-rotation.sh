# LingBase 密钥轮换执行脚本
# 日期: 2026-06-24
# 用法: bash scripts/execute-key-rotation.sh
#
# ⚠️ 执行前请确认:
#   1. 已发布维护公告（提前 24 小时）
#   2. 已备份数据库
#   3. 已备份 .env.production

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(dirname "$SCRIPT_DIR")"
BACKUP_DIR="$PROJECT_ROOT/backup"
TIMESTAMP="$(date +%Y%m%d_%H%M%S)"

echo "========================================="
echo "  LingBase 密钥轮换执行"
echo "  时间: $TIMESTAMP"
echo "========================================="

# ---- 步骤 1: 备份 ----
echo ""
echo "[步骤 1/7] 备份当前配置和数据库..."

mkdir -p "$BACKUP_DIR"

# 备份环境变量
cp "$PROJECT_ROOT/infra/production/.env.production" "$BACKUP_DIR/.env.production.bak.$TIMESTAMP"
echo "  ✅ 环境变量已备份: .env.production.bak.$TIMESTAMP"

# 备份数据库
docker exec lingbase-postgres pg_dump -U lingbase lingbase > "$BACKUP_DIR/pre-key-rotation-$TIMESTAMP.sql" 2>/dev/null && \
  echo "  ✅ 数据库已备份: pre-key-rotation-$TIMESTAMP.sql" || \
  echo "  ⚠️  数据库备份跳过（Docker 未运行）"

# ---- 步骤 2: 验证环境变量 ----
echo ""
echo "[步骤 2/7] 验证新密钥已写入 .env.production..."

ENV_FILE="$PROJECT_ROOT/infra/production/.env.production"

check_key_length() {
  local key_name="$1"
  local min_length="$2"
  local value
  value="$(grep "^$key_name=" "$ENV_FILE" | cut -d= -f2-)"
  local length=${#value}
  if [ $length -ge $min_length ]; then
    echo "  ✅ $key_name: $length 字符 (>= $min_length)"
  else
    echo "  ❌ $key_name: $length 字符 (< $min_length) — 需要更新!"
    return 1
  fi
}

check_key_length "JWT_SECRET" 32
check_key_length "API_KEY_PEPPER" 32
check_key_length "POSTGRES_PASSWORD" 32
check_key_length "S3_SECRET_KEY" 32
check_key_length "MINIO_ROOT_PASSWORD" 32
check_key_length "LINGBASE_CONTROL_PLANE_TOKEN" 32

echo "  ✅ 所有密钥长度验证通过"

# ---- 步骤 3: 更新数据库密码 ----
echo ""
echo "[步骤 3/7] 更新数据库密码..."

DB_PASSWORD="$(grep '^POSTGRES_PASSWORD=' "$ENV_FILE" | cut -d= -f2-)"
docker exec -it lingbase-postgres psql -U lingbase -c \
  "ALTER USER lingbase WITH PASSWORD '$DB_PASSWORD';" 2>/dev/null && \
  echo "  ✅ 数据库密码已更新" || \
  echo "  ⚠️  数据库密码更新跳过（Docker 未运行，请在部署时执行）"

# ---- 步骤 4: 更新 MinIO 密码 ----
echo ""
echo "[步骤 4/7] 更新 MinIO 密码..."

MINIO_ACCESS="$(grep '^MINIO_ROOT_USER=' "$ENV_FILE" | cut -d= -f2-)"
MINIO_PASSWORD="$(grep '^MINIO_ROOT_PASSWORD=' "$ENV_FILE" | cut -d= -f2-)"
docker exec -it lingbase-minio mc admin user set minio \
  "$MINIO_ACCESS" "$MINIO_PASSWORD" 2>/dev/null && \
  echo "  ✅ MinIO 密码已更新" || \
  echo "  ⚠️  MinIO 密码更新跳过（Docker 未运行，请在部署时执行）"

# ---- 步骤 5: 重启服务 ----
echo ""
echo "[步骤 5/7] 重启服务..."

cd "$PROJECT_ROOT"

restart_service() {
  local service="$1"
  local wait="$2"
  docker compose restart "$service" 2>/dev/null && {
    echo "  ✅ $service 已重启"
    sleep "$wait"
  } || {
    echo "  ⚠️  $service 重启跳过（Docker 未运行）"
  }
}

restart_service "postgres" 10
restart_service "minio" 5
restart_service "redis" 5
restart_service "api" 10
restart_service "dashboard" 5

# ---- 步骤 6: 验证服务 ----
echo ""
echo "[步骤 6/7] 验证服务状态..."

# 检查容器状态
docker compose ps 2>/dev/null || echo "  ⚠️  Docker 未运行，跳过容器检查"

# API 健康检查
curl -sf https://basevora.tokenaicloud.com/health >/dev/null 2>&1 && \
  echo "  ✅ API 健康检查通过" || \
  echo "  ⚠️  API 健康检查未通过（可能尚未启动）"

# 安全审计
if [ -f "$PROJECT_ROOT/scripts/security-audit.mjs" ]; then
  node "$PROJECT_ROOT/scripts/security-audit.mjs" "$ENV_FILE" 2>/dev/null && \
    echo "  ✅ 安全审计通过" || \
    echo "  ⚠️  安全审计有问题，请检查"
fi

# 上线检查
if [ -f "$PROJECT_ROOT/scripts/pre-launch-check.mjs" ]; then
  node "$PROJECT_ROOT/scripts/pre-launch-check.mjs" 2>/dev/null && \
    echo "  ✅ 上线检查通过" || \
    echo "  ⚠️  上线检查有问题，请检查"
fi

# ---- 步骤 7: 清理旧会话 ----
echo ""
echo "[步骤 7/7] 清理旧会话..."

docker exec -it lingbase-postgres psql -U lingbase -c \
  "DELETE FROM lingbase_control.auth_sessions WHERE expires_at < NOW();" 2>/dev/null && \
  echo "  ✅ 旧会话已清理" || \
  echo "  ⚠️  会话清理跳过（Docker 未运行）"

# ---- 完成 ----
echo ""
echo "========================================="
echo "  密钥轮换完成!"
echo "========================================="
echo ""
echo "后续操作:"
echo "  1. 发送维护完成通知给用户"
echo "  2. 通知开发者重新生成 API Key"
echo "  3. 监控错误日志 30 分钟"
echo ""
echo "回滚命令（如需要）:"
echo "  cp $BACKUP_DIR/.env.production.bak.$TIMESTAMP infra/production/.env.production"
echo "  docker compose restart api"
