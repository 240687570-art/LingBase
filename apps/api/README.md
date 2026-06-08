# LingBase API - 快速启动指南

## 🚀 启动 API 服务

### 1. 环境变量配置

创建 `.env` 文件（或复制 `.env.example`）：

```bash
# 基础配置
NODE_ENV=development
PORT=3001
HOST=0.0.0.0

# 数据库
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/lingbase

# Redis（可选，用于速率限制）
REDIS_URL=redis://localhost:6379

# JWT 密钥
JWT_SECRET=your-super-secret-jwt-key-change-in-production
API_KEY_PEPPER=your-api-key-pepper-change-in-production

# 会话配置
SESSION_TTL_SECONDS=3600

# 认证配置
PUBLIC_SIGNUP_ENABLED=true
AUTH_DELIVERY_PROVIDER=dev-log
AUTH_RETURN_TEST_TOKENS=true

# 存储配置（使用 MinIO 或 S3 兼容服务）
STORAGE_PROVIDER=minio
S3_ENDPOINT=http://localhost:9000
S3_ACCESS_KEY=minioadmin
S3_SECRET_KEY=minioadmin
S3_BUCKET=lingbase
S3_REGION=us-east-1
```

### 2. 启动 PostgreSQL

```bash
# Docker 方式
docker run -d \
  --name lingbase-postgres \
  -e POSTGRES_PASSWORD=postgres \
  -e POSTGRES_DB=lingbase \
  -p 5432:5432 \
  postgres:16-alpine

# 或使用本地 PostgreSQL
createdb lingbase
```

### 3. 启动 Redis（可选）

```bash
docker run -d \
  --name lingbase-redis \
  -p 6379:6379 \
  redis:7-alpine
```

### 4. 启动 API 服务

```bash
cd apps/api

# 开发模式（自动重启）
npm run dev

# 或生产模式
npm run build
npm start
```

### 5. 访问 Swagger UI

打开浏览器访问：
```
http://localhost:3001/docs
```

你会看到完整的 API 文档和交互式测试界面！

---

## 🧪 测试 API

### 健康检查

```bash
curl http://localhost:3001/health
```

预期响应：
```json
{
  "ok": true,
  "service": "lingbase-api",
  "version": "0.1.0"
}
```

### 用户注册

```bash
curl -X POST http://localhost:3001/v0/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "email": "test@example.com",
    "password": "password123",
    "name": "测试用户"
  }'
```

### 用户登录

```bash
curl -X POST http://localhost:3001/v0/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "test@example.com",
    "password": "password123"
  }'
```

保存返回的 `accessToken` 用于后续请求。

### 创建项目

```bash
curl -X POST http://localhost:3001/v0/projects \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_ACCESS_TOKEN" \
  -d '{
    "name": "我的第一个项目",
    "slug": "my-first-project"
  }'
```

### 列出项目

```bash
curl http://localhost:3001/v0/projects \
  -H "Authorization: Bearer YOUR_ACCESS_TOKEN"
```

---

## 📊 监控与日志

### 查看日志

开发模式下，日志会直接输出到控制台。

生产模式下，可以配置日志文件：

```bash
npm start > api.log 2>&1
```

### 性能监控

访问运行时状态：
```bash
curl http://localhost:3001/v0/runtime/status
```

---

## 🔧 常见问题

### Q: 端口被占用

A: 修改 `.env` 中的 `PORT` 变量，或停止占用端口的进程。

### Q: 数据库连接失败

A: 确保 PostgreSQL 正在运行，并且 `DATABASE_URL` 配置正确。

### Q: Swagger UI 无法访问

A: 检查 API 服务是否正常启动，查看控制台是否有错误信息。

### Q: 如何重置数据库？

A: 
```bash
dropdb lingbase
createdb lingbase
# 重新启动 API，会自动创建表结构
```

---

## 📚 相关文档

- [API 完整文档](./API-DOCUMENTATION.md)
- [React SDK 使用指南](../../packages/react/README.md)
- [生产环境部署](../../infra/production/README.md)
- [OSS 存储配置](../../infra/production/OSS.md)

---

## 🆘 获取帮助

遇到问题？

1. 查看 [API 文档](http://localhost:3001/docs)
2. 检查控制台日志
3. 搜索 [GitHub Issues](https://github.com/lingbase/lingbase/issues)
4. 联系技术支持：support@lingbase.com
