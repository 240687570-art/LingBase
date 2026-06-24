# LingBase OpenAPI 使用指南

**更新日期**: 2026-06-23
**版本**: v1.0
**API 基础路径**: /v0

---

## 一、快速开始

### 1.1 获取 API Key

1. 登录 [LingBase Dashboard](https://dashboard.lingbase.com)
2. 进入项目设置 -> API Keys
3. 点击“创建 API Key”
4. 复制保存（仅显示一次）

### 1.2 第一个请求

```bash
curl -X GET https://api.lingbase.com/v0/projects \
  -H "Authorization: Bearer YOUR_API_KEY"
```

### 1.3 SDK 安装

```bash
# JavaScript/TypeScript
npm install @lingbase/sdk

# React
npm install @lingbase/react
```

```typescript
import { createClient } from '@lingbase/sdk';

const client = createClient({
  url: 'https://api.lingbase.com',
  apiKey: 'YOUR_API_KEY',
});

// 查询数据
const { data } = await client.from('users').select('*');
```

---

## 二、认证方式

### 2.1 API Key 认证（推荐）

```bash
Authorization: Bearer lb_sk_xxxxxxxxxxxx
```

适用场景：
- 服务端应用
- 后台任务
- CI/CD 流水线

### 2.2 JWT Token 认证

```bash
# 登录获取 Token
POST /v0/auth/login
Content-Type: application/json

{
  "email": "user@example.com",
  "password": "your-password"
}

# 使用 Token
Authorization: Bearer eyJhbGciOiJIUzI1NiIs...
```

适用场景：
- 前端应用
- 用户会话管理

### 2.3 API Key 作用域

| 作用域 | 说明 | 权限 |
|---------|------|------|
| read | 只读 | SELECT 操作 |
| write | 读写 | SELECT/INSERT/UPDATE/DELETE |
| admin | 管理 | 全部操作 + 配置管理 |

---

## 三、核心 API 端点

### 3.1 健康检查

```
GET /health
```

响应：
```json
{
  "status": "ok",
  "version": "0.1.0",
  "timestamp": "2026-06-23T12:00:00Z"
}
```

### 3.2 项目管理

```
GET    /v0/projects          # 获取项目列表
POST   /v0/projects          # 创建项目
GET    /v0/projects/:id      # 获取项目详情
PATCH  /v0/projects/:id      # 更新项目
DELETE /v0/projects/:id      # 删除项目
```

### 3.3 数据库操作

```
GET    /v0/projects/:id/tables           # 获取表列表
POST   /v0/projects/:id/tables           # 创建表
GET    /v0/projects/:id/tables/:table    # 查询数据
POST   /v0/projects/:id/tables/:table    # 插入数据
PATCH  /v0/projects/:id/tables/:table    # 更新数据
DELETE /v0/projects/:id/tables/:table    # 删除数据
```

### 3.4 认证服务

```
POST /v0/auth/login           # 用户登录
POST /v0/auth/register        # 用户注册
POST /v0/auth/refresh         # 刷新 Token
POST /v0/auth/logout          # 用户登出
GET  /v0/auth/session         # 获取当前会话
GET  /v0/auth/sessions        # 获取活跃会话列表
DELETE /v0/auth/sessions/:id  # 吸销指定会话
```

### 3.5 存储服务

```
GET    /v0/projects/:id/storage/buckets              # 获取存储桶列表
POST   /v0/projects/:id/storage/buckets              # 创建存储桶
GET    /v0/projects/:id/storage/buckets/:bucket      # 获取文件列表
POST   /v0/projects/:id/storage/buckets/:bucket/upload  # 上传文件
GET    /v0/projects/:id/storage/buckets/:bucket/:path   # 下载文件
DELETE /v0/projects/:id/storage/buckets/:bucket/:path   # 删除文件
```

### 3.6 AI 服务

```
POST /v0/projects/:id/ai/relay     # AI 模型调用
POST /v0/projects/:id/ai/forge     # AI 代码生成
GET  /v0/projects/:id/ai/history   # AI 任务历史
```

---

## 四、错误处理

### 4.1 HTTP 状态码

| 状态码 | 含义 | 处理建议 |
|--------|------|----------|
| 200 | 成功 | 正常处理响应 |
| 201 | 创建成功 | 读取响应中的新资源 ID |
| 400 | 请求参数错误 | 检查请求体格式 |
| 401 | 未认证 | 检查 API Key 或 Token |
| 403 | 无权访问 | 检查权限配置 |
| 404 | 资源不存在 | 检查资源 ID |
| 429 | 请求过频 | 降低请求速率，检查 Rate Limit 头 |
| 500 | 服务器错误 | 重试或联系支持 |

### 4.2 错误响应格式

```json
{
  "error": {
    "code": "INVALID_API_KEY",
    "message": "The API key is invalid or expired",
    "details": {}
  }
}
```

### 4.3 重试策略

```typescript
async function withRetry(fn, maxRetries = 3) {
  for (let i = 0; i < maxRetries; i++) {
    try {
      return await fn();
    } catch (e) {
      if (e.status === 429 || e.status >= 500) {
        const delay = Math.min(1000 * Math.pow(2, i), 10000);
        await new Promise(r => setTimeout(r, delay));
        continue;
      }
      throw e;
    }
  }
  throw new Error('Max retries exceeded');
}
```

---

## 五、速率限制

### 5.1 限制策略

| 端点类型 | 限制 | 窗口 |
|---------|------|------|
| 认证类（登录/注册） | 8 次 | 60 秒 |
| 普通 API | 100 次 | 60 秒 |
| 存储上传 | 20 次 | 60 秒 |
| AI 调用 | 10 次 | 60 秒 |

### 5.2 响应头

```
X-RateLimit-Limit: 100
X-RateLimit-Remaining: 95
X-RateLimit-Reset: 1624567890
Retry-After: 59
```

---

## 六、最佳实践

### 6.1 安全

- 永远不要在客户端代码中暴露 API Key
- 使用环境变量存储凭证
- 定期轮换 API Key
- 为不同场景使用不同作用域的 Key

### 6.2 性能

- 使用分页查询大数据集
- 缓存频繁访问的数据
- 使用 batch 操作减少请求次数
- 实现重试机制处理临时错误

### 6.3 可靠性

- 实现指数退避重试
- 监控 Rate Limit 头信息
- 设置合理的请求超时时间
- 实现健康检查和自动故障转移

---

## 七、Swagger UI

启动服务后访问交互式文档：

```
开发环境: http://localhost:4300/docs
生产环境: https://api.lingbase.com/docs
```

Swagger UI 提供：
- 完整的 API 端点列表
- 请求/响应 Schema 定义
- 在线测试功能
- 代码生成（多语言）
