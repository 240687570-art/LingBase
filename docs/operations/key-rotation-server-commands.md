# LingBase 密钥轮换 — 服务器执行命令包
# ============================================
# 使用方法: SSH 登录 ECS 服务器后，逐步执行
# 服务器路径: /opt/lingbase
# 预计耗时: ~15 分钟
# ============================================

# ===== 步骤 0: 确认环境 =====
cd /opt/lingbase
docker compose --env-file infra/production/.env.production -f infra/production/docker-compose.yml ps

# ===== 步骤 1: 备份 =====
# 1a. 备份环境变量
cp infra/production/.env.production infra/production/.env.production.bak.$(date +%Y%m%d_%H%M%S)

# 1b. 备份数据库
mkdir -p /opt/lingbase/backups/pre-rotation
docker exec lingbase-postgres pg_dump -U lingbase lingbase > /opt/lingbase/backups/pre-rotation/dump-$(date +%Y%m%d_%H%M%S).sql

# 1c. 确认备份成功
ls -lh /opt/lingbase/backups/pre-rotation/

# ===== 步骤 2: 验证新密钥长度 =====
echo "--- 密钥长度检查 ---"
for key in JWT_SECRET API_KEY_PEPPER POSTGRES_PASSWORD S3_SECRET_KEY MINIO_ROOT_PASSWORD LINGBASE_CONTROL_PLANE_TOKEN; do
  val=$(grep "^$key=" infra/production/.env.production | cut -d= -f2-)
  echo "$key: ${#val} 字符"
done
# 所有密钥应 >= 32 字符

# ===== 步骤 3: 更新数据库密码 =====
NEW_DB_PASS=$(grep '^POSTGRES_PASSWORD=' infra/production/.env.production | cut -d= -f2-)
docker exec -i lingbase-postgres psql -U lingbase -c "ALTER USER lingbase WITH PASSWORD '$NEW_DB_PASS';"

# ===== 步骤 4: 更新 MinIO 密码 =====
MINIO_USER=$(grep '^MINIO_ROOT_USER=' infra/production/.env.production | cut -d= -f2-)
MINIO_PASS=$(grep '^MINIO_ROOT_PASSWORD=' infra/production/.env.production | cut -d= -f2-)
docker exec -i lingbase-minio mc admin user set minio "$MINIO_USER" "$MINIO_PASS"

# ===== 步骤 5: 重启服务（按顺序）=====
docker compose --env-file infra/production/.env.production -f infra/production/docker-compose.yml restart postgres
sleep 10
docker compose --env-file infra/production/.env.production -f infra/production/docker-compose.yml restart minio
sleep 5
docker compose --env-file infra/production/.env.production -f infra/production/docker-compose.yml restart redis
sleep 5
docker compose --env-file infra/production/.env.production -f infra/production/docker-compose.yml restart api
sleep 10
docker compose --env-file infra/production/.env.production -f infra/production/docker-compose.yml restart dashboard

# ===== 步骤 6: 验证服务 =====
# 6a. 检查容器状态
docker compose --env-file infra/production/.env.production -f infra/production/docker-compose.yml ps

# 6b. API 健康检查
curl -s http://127.0.0.1/api/health | head -20

# 6c. 运行时状态
curl -s http://127.0.0.1/api/v0/runtime/status | head -20

# 6d. 外部健康检查
curl -sk https://basevora.tokenaicloud.com/api/health | head -20

# ===== 步骤 7: 清理旧会话（可选）=====
docker exec -i lingbase-postgres psql -U lingbase -c "DELETE FROM lingbase_control.auth_sessions WHERE expires_at < NOW();"

# ===== 步骤 8: 检查迁移状态 =====
docker exec -i lingbase-postgres psql -U lingbase -c "SELECT name, applied_at FROM lingbase_control._migrations ORDER BY name;"

# ===== 完成 =====
echo ""
echo "========================================="
echo "  密钥轮换完成!"
echo "========================================="
echo ""
echo "后续操作:"
echo "  1. 通知用户重新登录"
echo "  2. 通知开发者重新生成 API Key"
echo "  3. 监控错误日志 30 分钟: docker compose logs -f api"
echo ""
echo "回滚命令（如需要）:"
echo "  cp infra/production/.env.production.bak.<TIMESTAMP> infra/production/.env.production"
echo "  docker compose --env-file infra/production/.env.production -f infra/production/docker-compose.yml restart api"
