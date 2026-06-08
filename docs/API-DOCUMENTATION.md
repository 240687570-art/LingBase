# LingBase API 文档

## 📖 交互式 API 文档

LingBase API 提供了基于 **Swagger UI** 的交互式文档，方便开发者快速了解和测试 API。

### 访问地址

启动 API 服务后，访问以下地址查看文档：

```
http://localhost:3001/docs
```

生产环境（假设部署在 example.com）：
```
https://api.example.com/docs
```

---

## 🔐 认证方式

LingBase API 支持两种认证方式：

### 1. JWT Bearer Token（项目用户）

用于普通用户操作（数据库 CRUD、文件上传等）

**获取 Token**:
```bash
POST /v0/auth/login
Content-Type: application/json

{
  "email": "user@example.com",
  "password": "your-password"
}
```

**使用 Token**:
```bash
GET /v0/projects/my-project/tables
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

### 2. API Key（平台账户）

用于管理操作（创建项目、管理团队等）

**获取 API Key**:
从平台账户控制台获取

**使用 API Key**:
```bash
GET /v0/platform/me
X-API-Key: your-api-key-here
```

---

## 📋 API 端点概览

### 认证模块 (`/v0/auth/*`)

| 方法 | 路径 | 描述 | 认证 |
|------|------|------|------|
| POST | `/v0/auth/register` | 用户注册 | 无 |
| POST | `/v0/auth/login` | 用户登录 | 无 |
| POST | `/v0/auth/logout` | 用户登出 | JWT |
| POST | `/v0/auth/refresh` | 刷新 Token | Refresh Token |
| POST | `/v0/auth/forgot-password` | 忘记密码 | 无 |
| POST | `/v0/auth/reset-password` | 重置密码 | Token |

### 项目管理 (`/v0/projects/*`)

| 方法 | 路径 | 描述 | 认证 |
|------|------|------|------|
| GET | `/v0/projects` | 列出所有项目 | JWT / API Key |
| POST | `/v0/projects` | 创建项目 | JWT / API Key |
| GET | `/v0/projects/:id` | 获取项目详情 | JWT / API Key |
| PATCH | `/v0/projects/:id` | 更新项目 | JWT / API Key |
| DELETE | `/v0/projects/:id` | 删除项目 | JWT / API Key |

### 数据库模块 (`/v0/projects/:projectId/tables/*`)

| 方法 | 路径 | 描述 | 认证 |
|------|------|------|------|
| GET | `/v0/projects/:projectId/tables` | 列出所有表 | JWT |
| POST | `/v0/projects/:projectId/tables` | 创建表 | JWT |
| GET | `/v0/projects/:projectId/tables/:name` | 获取表结构 | JWT |
| DELETE | `/v0/projects/:projectId/tables/:name` | 删除表 | JWT |

#### 数据操作

| 方法 | 路径 | 描述 | 认证 |
|------|------|------|------|
| GET | `/v0/projects/:projectId/tables/:name/rows` | 查询数据 | JWT |
| POST | `/v0/projects/:projectId/tables/:name/rows` | 插入数据 | JWT |
| PATCH | `/v0/projects/:projectId/tables/:name/rows/:id` | 更新数据 | JWT |
| DELETE | `/v0/projects/:projectId/tables/:name/rows/:id` | 删除数据 | JWT |

### 存储模块 (`/v0/projects/:projectId/storage/*`)

| 方法 | 路径 | 描述 | 认证 |
|------|------|------|------|
| POST | `/v0/projects/:projectId/storage/upload` | 上传文件 | JWT |
| GET | `/v0/projects/:projectId/storage/download/:key` | 下载文件 | JWT |
| DELETE | `/v0/projects/:projectId/storage/:key` | 删除文件 | JWT |
| GET | `/v0/projects/:projectId/storage/list` | 列出文件 | JWT |

### AI 引擎 (`/v0/projects/:projectId/ai/*`)

| 方法 | 路径 | 描述 | 认证 |
|------|------|------|------|
| POST | `/v0/projects/:projectId/ai/chat` | AI 对话 | JWT |
| POST | `/v0/projects/:projectId/ai/completion` | 文本补全 | JWT |
| POST | `/v0/projects/:projectId/ai/embedding` | 向量嵌入 | JWT |

### 团队协作 (`/v0/projects/:projectId/members/*`)

| 方法 | 路径 | 描述 | 认证 |
|------|------|------|------|
| GET | `/v0/projects/:projectId/members` | 列出成员 | JWT (Admin) |
| POST | `/v0/projects/:projectId/members` | 邀请成员 | JWT (Admin) |
| DELETE | `/v0/projects/:projectId/members/:userId` | 移除成员 | JWT (Admin) |

### 平台管理 (`/v0/platform/*`)

| 方法 | 路径 | 描述 | 认证 |
|------|------|------|------|
| GET | `/v0/platform/me` | 获取平台账户信息 | API Key |
| GET | `/v0/platform/accounts` | 列出所有账户 | API Key |
| POST | `/v0/platform/accounts` | 创建平台账户 | API Key |

---

## 💻 代码示例

### JavaScript/TypeScript

```typescript
import { LingBaseClient } from '@lingbase/sdk-js';

const client = new LingBaseClient({
  apiUrl: 'http://localhost:3001',
  platformToken: 'your-platform-token'
});

// 登录
const session = await client.login('my-project', {
  email: 'user@example.com',
  password: 'password123'
});

// 查询数据
const users = await client.from('my-project', 'users').select({
  where: { status: 'active' },
  limit: 10
});

// 上传文件
const uploadUrl = await client.uploadFile(
  'my-project',
  file,
  'uploads/avatar.png'
);
```

### React Hooks

```tsx
import { useAuth, useDatabase } from '@lingbase/react';

function UserProfile() {
  const { authUser } = useAuth('my-project');
  const db = useDatabase('my-project');
  
  const loadProfile = async () => {
    const profiles = await db.from('profiles').select({
      where: { userId: authUser?.id }
    });
    return profiles[0];
  };
  
  return <div>{/* ... */}</div>;
}
```

### cURL

```bash
# 登录
curl -X POST http://localhost:3001/v0/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"user@example.com","password":"password123"}'

# 查询数据
curl -X GET "http://localhost:3001/v0/projects/my-project/tables/users/rows?where={\"status\":\"active\"}" \
  -H "Authorization: Bearer YOUR_JWT_TOKEN"

# 上传文件
curl -X POST http://localhost:3001/v0/projects/my-project/storage/upload \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -F "file=@avatar.png" \
  -F "path=uploads/avatar.png"
```

### Python

```python
import requests

API_URL = "http://localhost:3001"
PROJECT_ID = "my-project"

# 登录
response = requests.post(f"{API_URL}/v0/auth/login", json={
    "email": "user@example.com",
    "password": "password123"
})
token = response.json()["data"]["session"]["accessToken"]

# 查询数据
headers = {"Authorization": f"Bearer {token}"}
response = requests.get(
    f"{API_URL}/v0/projects/{PROJECT_ID}/tables/users/rows",
    headers=headers,
    params={"where": {"status": "active"}}
)
users = response.json()["data"]
```

---

## 📊 响应格式

### 成功响应

```json
{
  "data": {
    // 响应数据
  },
  "meta": {
    "page": 1,
    "limit": 20,
    "total": 100
  }
}
```

### 错误响应

```json
{
  "error": "Invalid credentials",
  "code": "AUTH_INVALID_CREDENTIALS",
  "details": {
    "field": "password",
    "message": "Password is incorrect"
  }
}
```

### 常见错误码

| 错误码 | HTTP 状态 | 描述 |
|--------|-----------|------|
| `AUTH_INVALID_CREDENTIALS` | 401 | 认证失败 |
| `AUTH_TOKEN_EXPIRED` | 401 | Token 已过期 |
| `FORBIDDEN` | 403 | 权限不足 |
| `NOT_FOUND` | 404 | 资源不存在 |
| `VALIDATION_ERROR` | 400 | 参数验证失败 |
| `RATE_LIMIT_EXCEEDED` | 429 | 请求频率超限 |
| `INTERNAL_ERROR` | 500 | 服务器内部错误 |

---

## 🔧 开发工具集成

### Postman

导入 OpenAPI spec:
```
http://localhost:3001/docs/json
```

### Insomnia

同样支持导入 OpenAPI spec。

### VS Code REST Client

创建 `.http` 文件：

```http
### 登录
POST http://localhost:3001/v0/auth/login
Content-Type: application/json

{
  "email": "user@example.com",
  "password": "password123"
}

### 查询数据
GET http://localhost:3001/v0/projects/my-project/tables/users/rows
Authorization: Bearer {{token}}
```

---

## 📝 更新日志

### v0.1.0 (2026-06-08)

- ✅ 初始版本发布
- ✅ 集成 Swagger UI
- ✅ 完整的 API 文档
- ✅ 交互式测试功能
- ✅ 多语言代码示例

---

## ❓ 常见问题

### Q: 如何获取 API Key？

A: 登录平台控制台，进入"账户设置" > "API Keys"，点击"生成新密钥"。

### Q: Token 有效期多久？

A: Access Token 有效期为 1 小时，Refresh Token 有效期为 7 天。建议实现自动刷新机制。

### Q: 如何切换项目？

A: 在 URL 路径中指定不同的 `projectId`，或在 React SDK 中使用 `setProjectId()`。

### Q: 有请求频率限制吗？

A: 是的，默认限制为每分钟 60 次请求。如需提升限额，请联系技术支持。

---

## 📞 技术支持

- 📧 Email: support@lingbase.com
- 📚 文档: https://docs.lingbase.com
- 💬 Discord: https://discord.gg/lingbase
- 🐛 Issues: https://github.com/lingbase/lingbase/issues
