# LingBase 密钥轮换 Runbook

**文档版本**: v1.0
**执行日期**: 2026-06-23
**执行人**: [待填写]

---

## 一、轮换范围

本次轮换以下 6 个密钥（升级至 >= 32 字符）：

| 密钥 | 旧长度 | 新长度 | 影响 |
|------|---------|---------|------|
| JWT_SECRET | 16 | 64 | 所有用户会话失效，需重新登录 |
| API_KEY_PEPPER | 16 | 64 | 所有 API Key 失效，需重新生成 |
| POSTGRES_PASSWORD | 16 | 43 | 数据库连接重启 |
| S3_SECRET_KEY | 16 | 64 | MinIO 连接重启 |
| MINIO_ROOT_PASSWORD | 16 | 43 | MinIO 管理员密码更新 |
| LINGBASE_CONTROL_PLANE_TOKEN | 16 | 64 | 控制面管理 Token 更新 |

---

## 二、执行步骤

### 步骤 1: 备份当前配置（5 分钟）

```bash
# 备份当前环境变量
cp infra/production/.env.production infra/production/.env.production.bak.$(date +%Y%m%d_%H%M%S)

# 备份数据库
docker exec lingbase-postgres pg_dump -U lingbase lingbase > backup/pre-key-rotation-$(date +%Y%m%d_%H%M%S).sql
```

### 步骤 2: 更新环境变量（5 分钟）

.env.production 已更新完成，新密钥已写入。

### 步骤 3: 更新数据库密码（5 分钟）

```bash
# 连接数据库修改用户密码
docker exec -it lingbase-postgres psql -U lingbase -c "ALTER USER lingbase WITH PASSWORD 'DXlOkGpJdaPgIlG2QYbzM66QyRFzvLgkRfVakjTKeZw';"
```

### 步骤 4: 更新 MinIO 密码（5 分钟）

```bash
# MinIO 密码通过环境变量设置，重启即生效
# 如果 MinIO 有持久化的管理员密码，需要通过 mc 工具更新
docker exec -it lingbase-minio mc admin user set minio d930e87fc2a45b16 'nWXEFR-U3kAwiQSAPuAh4g98Y8HFMrGfGHfrFT2im7U'
```

### 步骤 5: 重启服务（5 分钟）

```bash
# 按顺序重启
docker compose restart postgres
sleep 10
docker compose restart minio
sleep 5
docker compose restart redis
sleep 5
docker compose restart api
sleep 10
docker compose restart dashboard
```

### 步骤 6: 验证服务正常（10 分钟）

```bash
# 检查服务状态
docker compose ps

# 检查 API 健康
curl https://basevora.tokenaicloud.com/health

# 运行安全审计
node scripts/security-audit.mjs infra/production/.env.production

# 运行上线检查
node scripts/pre-launch-check.mjs
```

### 步骤 7: 清理旧会话（5 分钟）

```sql
-- 清理旧的 JWT 会话（可选，加速生效）
DELETE FROM auth_sessions WHERE expires_at < NOW();
```

---

## 三、用户影响与通知

### 影响范围

- 所有登录用户需要重新登录
- 所有 API Key 需要重新生成
- 服务重启期间约 1-2 分钟不可用

### 通知时间线

| 时间 | 操作 |
|------|------|
| T-24h | 发布维护公告 |
| T-1h | 再次提醒 |
| T+0 | 执行轮换 |
| T+5min | 发布完成通知 |

---

## 四、回滚方案

如果轮换后出现问题：

```bash
# 恢复备份的环境变量
cp infra/production/.env.production.bak.YYYYMMDD_HHMMSS infra/production/.env.production

# 重启服务
docker compose restart api

# 恢复数据库密码
docker exec -it lingbase-postgres psql -U lingbase -c "ALTER USER lingbase WITH PASSWORD '旧密码';"
```

---

## 五、检查清单

- [ ] 备份当前配置
- [ ] 备份数据库
- [ ] 更新数据库密码
- [ ] 更新 MinIO 密码
- [ ] 重启所有服务
- [ ] 验证 API 健康
- [ ] 运行安全审计
- [ ] 发布用户通知

---

*执行完成后记录实际时间和结果。*
