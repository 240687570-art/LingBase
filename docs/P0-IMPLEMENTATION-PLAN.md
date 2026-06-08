# P0 短板补齐实施计划

**开始日期**: 2026-06-08  
**预计完成**: 2026-07-08 (4周)  
**状态**: 🚧 进行中

---

## 📋 任务清单

### ✅ 已完成
- [x] OSS/COS 存储适配器代码框架创建

### 🔄 进行中
- [ ] OSS/COS 配置集成和依赖安装

### ⏳ 待开始
1. [ ] 实时订阅 (Realtime) - Week 1-2
2. [ ] Row Level Security (RLS) - Week 1-2
3. [ ] 备份与恢复 - Week 1-2
4. [ ] 监控与告警 - Week 3-4
5. [ ] React/Vue SDK Hooks - Week 3-4
6. [ ] API 文档完善 - 持续
7. [ ] 微信支付集成 - Week 3

---

## 1️⃣ OSS/COS 存储适配器 (当前任务)

### 已完成
✅ 创建了 `storage-provider-oss.ts` - 阿里云 OSS 适配器  
✅ 创建了 `storage-provider-cos.ts` - 腾讯云 COS 适配器

### 待完成
- [ ] 安装依赖包
  ```bash
  npm install ali-oss cos-nodejs-sdk-v5
  npm install --save-dev @types/ali-oss
  ```

- [ ] 更新 `config.ts` 添加 OSS/COS 配置字段
  ```typescript
  // OSS 配置
  ossAccessKey?: string;
  ossSecretKey?: string;
  ossRegion?: string;
  ossBucket?: string;
  ossEndpoint?: string;
  ossSecure?: boolean;
  
  // COS 配置
  cosSecretId?: string;
  cosSecretKey?: string;
  cosRegion?: string;
  cosBucket?: string;
  cosDomain?: string;
  ```

- [ ] 更新 `storage.ts` 路由，根据配置选择 provider
  ```typescript
  function createStorageProvider(config: ApiConfig): StorageProvider {
    switch (config.storageProvider) {
      case "oss":
        return new AliyunOSSProvider(config);
      case "cos":
        return new TencentCOSProvider(config);
      case "s3":
      default:
        return new S3StorageProvider(config);
    }
  }
  ```

- [ ] 添加环境变量示例到 `.env.example`
  ```env
  # OSS Configuration
  STORAGE_PROVIDER=oss
  OSS_ACCESS_KEY=your-access-key
  OSS_SECRET_KEY=your-secret-key
  OSS_REGION=oss-cn-hangzhou
  OSS_BUCKET=your-bucket-name
  
  # COS Configuration
  STORAGE_PROVIDER=cos
  COS_SECRET_ID=your-secret-id
  COS_SECRET_KEY=your-secret-key
  COS_REGION=ap-guangzhou
  COS_BUCKET=your-bucket-name-1234567890
  ```

- [ ] 编写单元测试
- [ ] 本地测试验证

**预计工作量**: 1天

---

## 2️⃣ 实时订阅 (Realtime) - PostgreSQL LISTEN/NOTIFY

### 技术方案
使用 PostgreSQL 的 LISTEN/NOTIFY 机制实现实时订阅：

1. **数据库层**: 
   - 创建触发器函数，在数据变化时发送 NOTIFY
   - 监听特定 channel

2. **API 层**:
   - WebSocket 服务器 (使用 `ws` 库)
   - 订阅管理
   - 消息广播

3. **SDK 层**:
   - `realtime.subscribe(table, callback)`
   - 自动重连
   - 心跳检测

### 实施步骤

#### Step 1: 数据库触发器 (Day 1)
```sql
-- 创建 realtime 通知函数
CREATE OR REPLACE FUNCTION notify_realtime()
RETURNS TRIGGER AS $$
BEGIN
  PERFORM pg_notify(
    'realtime:' || TG_TABLE_NAME,
    json_build_object(
      'type', TG_OP,
      'record', CASE WHEN TG_OP = 'DELETE' THEN OLD ELSE NEW END
    )::text
  );
  RETURN NULL;
END;
$$ LANGUAGE plpgsql;

-- 为每个表添加触发器
CREATE TRIGGER realtime_todos
  AFTER INSERT OR UPDATE OR DELETE ON app_todos
  FOR EACH ROW EXECUTE FUNCTION notify_realtime();
```

#### Step 2: WebSocket 服务器 (Day 2-3)
```typescript
// apps/api/src/realtime-server.ts
import WebSocket from "ws";
import { Pool } from "pg";

export class RealtimeServer {
  private wss: WebSocket.Server;
  private subscriptions: Map<string, Set<WebSocket>> = new Map();
  
  constructor(private pool: Pool, port: number) {
    this.wss = new WebSocket.Server({ port });
    this.setupListeners();
  }
  
  private setupListeners() {
    const client = await this.pool.connect();
    await client.query("LISTEN realtime:*");
    
    client.on("notification", (msg) => {
      const channel = msg.channel;
      const payload = JSON.parse(msg.payload);
      this.broadcast(channel, payload);
    });
  }
  
  private broadcast(channel: string, data: any) {
    const subscribers = this.subscriptions.get(channel);
    if (subscribers) {
      subscribers.forEach(ws => {
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify(data));
        }
      });
    }
  }
}
```

#### Step 3: SDK 集成 (Day 4-5)
```typescript
// packages/sdk-js/src/realtime.ts
export class RealtimeClient {
  private ws: WebSocket | null = null;
  private subscriptions: Map<string, Function[]> = new Map();
  
  subscribe(table: string, callback: (data: any) => void) {
    const channel = `realtime:${table}`;
    
    if (!this.subscriptions.has(channel)) {
      this.subscriptions.set(channel, []);
    }
    
    this.subscriptions.get(channel)!.push(callback);
    
    // 建立 WebSocket 连接
    if (!this.ws) {
      this.connect();
    }
    
    return () => this.unsubscribe(channel, callback);
  }
  
  private connect() {
    this.ws = new WebSocket(this.realtimeUrl);
    this.ws.onmessage = (event) => {
      const data = JSON.parse(event.data);
      const callbacks = this.subscriptions.get(data.channel);
      if (callbacks) {
        callbacks.forEach(cb => cb(data.payload));
      }
    };
  }
}
```

#### Step 4: 测试和优化 (Day 6-7)
- 压力测试
- 断线重连测试
- 性能优化

**预计工作量**: 2周

---

## 3️⃣ Row Level Security (RLS)

### 技术方案
利用 PostgreSQL 的 RLS 功能实现行级安全：

1. **启用 RLS**: 对所有用户表启用
2. **策略定义**: 基于 JWT token 中的用户 ID
3. **SDK 支持**: 自动携带认证信息

### 实施步骤

#### Step 1: 启用 RLS (Day 1)
```sql
-- 为用户表启用 RLS
ALTER TABLE auth_users ENABLE ROW LEVEL SECURITY;

-- 创建策略：用户只能查看自己的数据
CREATE POLICY users_view_own ON auth_users
  FOR SELECT
  USING (auth.uid() = id);

-- 创建策略：用户只能修改自己的数据
CREATE POLICY users_update_own ON auth_users
  FOR UPDATE
  USING (auth.uid() = id);
```

#### Step 2: JWT 认证集成 (Day 2-3)
```typescript
// apps/api/src/rls-middleware.ts
export function rlsMiddleware(request: FastifyRequest, reply: FastifyReply, done: () => void) {
  const token = request.headers.authorization?.replace("Bearer ", "");
  
  if (token) {
    try {
      const decoded = jwt.verify(token, config.jwtSecret);
      // 设置 PostgreSQL session variable
      request.pgClient.query(`SET request.jwt.claims.user_id = '${decoded.sub}'`);
    } catch (error) {
      reply.code(401).send({ error: "Invalid token" });
      return;
    }
  }
  
  done();
}
```

#### Step 3: SDK 自动携带 Token (Day 4-5)
```typescript
// packages/sdk-js/src/client.ts
export class LingBaseClient {
  async from(table: string) {
    return {
      select: async (options?: QueryOptions) => {
        const response = await fetch(`${this.baseUrl}/rest/v1/${table}`, {
          headers: {
            Authorization: `Bearer ${this.token}`,
            ...options?.headers
          }
        });
        return response.json();
      }
    };
  }
}
```

#### Step 4: 测试和文档 (Day 6-7)
- 权限测试
- 边界情况测试
- 编写 RLS 指南

**预计工作量**: 2周

---

## 4️⃣ 备份与恢复

### 技术方案
使用 `pg_dump` 和定时任务实现自动备份：

1. **备份脚本**: 每日全量备份 + WAL 日志
2. **存储**: 上传到对象存储 (OSS/COS/S3)
3. **恢复工具**: 一键恢复脚本

### 实施步骤

#### Step 1: 备份脚本 (Day 1-2)
```bash
#!/bin/bash
# scripts/backup.sh

BACKUP_DIR="/backups/$(date +%Y%m%d_%H%M%S)"
mkdir -p $BACKUP_DIR

# 全量备份
pg_dump -h $DB_HOST -U $DB_USER -d $DB_NAME -F c -f $BACKUP_DIR/full.dump

# 压缩
gzip $BACKUP_DIR/full.dump

# 上传到对象存储
aws s3 cp $BACKUP_DIR/full.dump.gz s3://$BACKUP_BUCKET/backups/

# 清理旧备份 (保留30天)
find /backups -name "*.gz" -mtime +30 -delete
```

#### Step 2: 定时任务 (Day 3)
```cron
# crontab -e
# 每天凌晨2点备份
0 2 * * * /opt/lingbase/scripts/backup.sh >> /var/log/lingbase-backup.log 2>&1
```

#### Step 3: 恢复工具 (Day 4-5)
```bash
#!/bin/bash
# scripts/restore.sh

BACKUP_FILE=$1

if [ -z "$BACKUP_FILE" ]; then
  echo "Usage: restore.sh <backup-file>"
  exit 1
fi

# 下载备份
aws s3 cp s3://$BACKUP_BUCKET/backups/$BACKUP_FILE /tmp/restore.dump.gz

# 解压
gunzip /tmp/restore.dump.gz

# 恢复
pg_restore -h $DB_HOST -U $DB_USER -d $DB_NAME -c /tmp/restore.dump

echo "Restore completed!"
```

#### Step 4: Dashboard UI (Day 6-7)
- 备份列表页面
- 一键恢复按钮
- 备份设置界面

**预计工作量**: 2周

---

## 5️⃣ 监控与告警

### 技术方案
使用 Prometheus + Grafana + Alertmanager：

1. **指标收集**: API 延迟、错误率、数据库连接数等
2. **可视化**: Grafana Dashboard
3. **告警**: Slack/邮件/短信通知

### 实施步骤

#### Step 1: Prometheus 配置 (Day 1-2)
```yaml
# infra/prometheus/prometheus.yml
global:
  scrape_interval: 15s

scrape_configs:
  - job_name: 'lingbase-api'
    static_configs:
      - targets: ['api:4300']
    metrics_path: '/metrics'
    
  - job_name: 'postgres'
    static_configs:
      - targets: ['postgres-exporter:9187']
```

#### Step 2: API 指标暴露 (Day 3-4)
```typescript
// apps/api/src/metrics.ts
import promClient from "prom-client";

const httpRequestDuration = new promClient.Histogram({
  name: "http_request_duration_seconds",
  help: "Duration of HTTP requests in seconds",
  labelNames: ["method", "route", "status_code"]
});

// Fastify middleware
app.addHook("onResponse", (request, reply, done) => {
  httpRequestDuration
    .labels(request.method, request.url, reply.statusCode.toString())
    .observe(reply.getResponseTime() / 1000);
  done();
});
```

#### Step 3: Grafana Dashboard (Day 5-6)
- API 性能面板
- 数据库监控面板
- 存储使用情况面板

#### Step 4: 告警规则 (Day 7)
```yaml
# infra/alertmanager/rules.yml
groups:
  - name: lingbase-alerts
    rules:
      - alert: HighErrorRate
        expr: rate(http_requests_total{status=~"5.."}[5m]) > 0.1
        for: 5m
        annotations:
          summary: "High error rate detected"
          
      - alert: DatabaseConnectionPoolExhausted
        expr: pg_stat_activity_count{state="active"} > 90
        for: 2m
        annotations:
          summary: "Database connection pool nearly exhausted"
```

**预计工作量**: 2周

---

## 6️⃣ React/Vue SDK Hooks

### 技术方案
提供便捷的 Hooks 简化前端开发：

1. **React Hooks**: `useQuery`, `useMutation`, `useSubscription`
2. **Vue Composables**: `useQuery`, `useMutation`, `useSubscription`
3. **缓存**: SWR/TanStack Query 集成

### 实施步骤

#### Step 1: React Hooks (Day 1-3)
```typescript
// packages/sdk-react/src/hooks.ts
import { useState, useEffect } from "react";
import { LingBaseClient } from "@lingbase/sdk-js";

export function useQuery<T>(table: string, options?: QueryOptions) {
  const [data, setData] = useState<T[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);
  
  useEffect(() => {
    const client = new LingBaseClient({ /* config */ });
    
    client.from(table)
      .select(options)
      .then(setData)
      .catch(setError)
      .finally(() => setLoading(false));
  }, [table]);
  
  return { data, loading, error };
}

export function useMutation(table: string) {
  const client = new LingBaseClient({ /* config */ });
  
  const insert = async (record: any) => {
    return client.from(table).insert(record);
  };
  
  const update = async (id: string, record: any) => {
    return client.from(table).update(record).eq("id", id);
  };
  
  const remove = async (id: string) => {
    return client.from(table).delete().eq("id", id);
  };
  
  return { insert, update, remove };
}
```

#### Step 2: Vue Composables (Day 4-6)
```typescript
// packages/sdk-vue/src/composables.ts
import { ref, onMounted } from "vue";
import { LingBaseClient } from "@lingbase/sdk-js";

export function useQuery<T>(table: string, options?: QueryOptions) {
  const data = ref<T[]>([]);
  const loading = ref(true);
  const error = ref<Error | null>(null);
  
  onMounted(async () => {
    const client = new LingBaseClient({ /* config */ });
    
    try {
      data.value = await client.from(table).select(options);
    } catch (e) {
      error.value = e as Error;
    } finally {
      loading.value = false;
    }
  });
  
  return { data, loading, error };
}
```

#### Step 3: 文档和示例 (Day 7)
- React 示例项目
- Vue 示例项目
- API 文档

**预计工作量**: 2周

---

## 7️⃣ API 文档完善

### 技术方案
使用 OpenAPI/Swagger 自动生成 API 文档：

1. **Fastify Swagger**: 自动从路由生成
2. **交互式文档**: Swagger UI
3. **SDK 生成**: 从 OpenAPI spec 生成客户端代码

### 实施步骤

#### Step 1: 集成 Fastify Swagger (Day 1-2)
```typescript
// apps/api/src/swagger.ts
import fastifySwagger from "@fastify/swagger";
import fastifySwaggerUi from "@fastify/swagger-ui";

app.register(fastifySwagger, {
  openapi: {
    info: {
      title: "LingBase API",
      version: "0.1.0"
    }
  }
});

app.register(fastifySwaggerUi, {
  routePrefix: "/docs"
});
```

#### Step 2: 添加路由注释 (Day 3-5)
```typescript
app.post("/v0/projects/:projectId/tables", {
  schema: {
    description: "Create a new table",
    tags: ["tables"],
    body: {
      type: "object",
      properties: {
        name: { type: "string" },
        columns: { type: "array" }
      }
    },
    response: {
      201: {
        description: "Table created successfully"
      }
    }
  }
}, handler);
```

#### Step 3: 编写使用指南 (持续)
- 快速入门
- 认证指南
- 各模块详细文档
- 最佳实践

**预计工作量**: 持续进行

---

## 8️⃣ 微信支付集成

### 技术方案
使用微信支付官方 SDK：

1. **Native 支付**: PC 端扫码支付
2. **JSAPI 支付**: 微信内 H5 支付
3. **回调处理**: 异步通知验证

### 实施步骤

#### Step 1: 安装依赖 (Day 1)
```bash
npm install wechatpay-node-v3
```

#### Step 2: 支付接口 (Day 2-3)
```typescript
// apps/api/src/billing-payments.ts
import WechatPay from "wechatpay-node-v3";

const wxpay = new WechatPay({
  appid: config.wechatPayAppId,
  mchid: config.wechatPayMchId,
  publicKey: fs.readFileSync(config.wechatPayPublicKeyPath),
  privateKey: fs.readFileSync(config.wechatPayPrivateKeyPath),
  key: config.wechatPayApiV3Key
});

app.post("/v0/billing/orders/:orderId/pay/wechat", async (request, reply) => {
  const { orderId } = request.params as { orderId: string };
  
  const order = await store.getBillingOrder(orderId);
  if (!order) {
    return reply.code(404).send({ error: "Order not found" });
  }
  
  // 创建 Native 支付二维码
  const result = await wxpay.transactions_native({
    description: order.description,
    out_trade_no: order.id,
    notify_url: config.wechatPayNotifyUrl,
    amount: {
      total: order.amountCents,
      currency: "CNY"
    }
  });
  
  return {
    code_url: result.code_url, // 二维码链接
    order_id: order.id
  };
});
```

#### Step 3: 回调处理 (Day 4)
```typescript
app.post("/v0/billing/webhooks/wechat", async (request, reply) => {
  const signature = request.headers["wechatpay-signature"];
  const timestamp = request.headers["wechatpay-timestamp"];
  const nonce = request.headers["wechatpay-nonce"];
  
  // 验证签名
  const isValid = wxpay.verifySign({
    signature,
    timestamp,
    nonce,
    body: JSON.stringify(request.body)
  });
  
  if (!isValid) {
    return reply.code(401).send({ error: "Invalid signature" });
  }
  
  // 处理支付成功
  const { out_trade_no, trade_state } = request.body;
  if (trade_state === "SUCCESS") {
    await store.markOrderPaid(out_trade_no);
  }
  
  return { code: "SUCCESS", message: "OK" };
});
```

#### Step 4: Dashboard UI (Day 5)
- 支付方式选择
- 二维码显示
- 支付状态轮询

**预计工作量**: 1周

---

## 📊 进度跟踪

| 任务 | 预计开始 | 预计结束 | 实际进度 | 状态 |
|------|---------|---------|---------|------|
| OSS/COS 适配器 | 2026-06-08 | 2026-06-09 | 20% | 🔄 进行中 |
| 实时订阅 | 2026-06-09 | 2026-06-22 | 0% | ⏳ 待开始 |
| RLS | 2026-06-09 | 2026-06-22 | 0% | ⏳ 待开始 |
| 备份恢复 | 2026-06-09 | 2026-06-22 | 0% | ⏳ 待开始 |
| 监控告警 | 2026-06-23 | 2026-07-06 | 0% | ⏳ 待开始 |
| React/Vue SDK | 2026-06-23 | 2026-07-06 | 0% | ⏳ 待开始 |
| API 文档 | 持续 | 持续 | 0% | ⏳ 待开始 |
| 微信支付 | 2026-06-23 | 2026-06-30 | 0% | ⏳ 待开始 |

---

## 🎯 里程碑

### Milestone 1: Week 2 (2026-06-22)
- ✅ OSS/COS 适配器完成
- ✅ 实时订阅完成
- ✅ RLS 完成
- ✅ 备份恢复完成

**交付物**: 生产可用的核心功能

### Milestone 2: Week 4 (2026-07-06)
- ✅ 监控告警完成
- ✅ React/Vue SDK 完成
- ✅ 微信支付完成
- ✅ API 文档初版完成

**交付物**: 完整的商业化产品

---

## 💡 注意事项

1. **并行开发**: 部分任务可以并行进行（如 OSS/COS 和 API 文档）
2. **优先级调整**: 根据用户反馈动态调整优先级
3. **质量保证**: 每个任务完成后必须编写测试
4. **文档同步**: 代码和文档必须同步更新
5. **向后兼容**: 确保新功能不破坏现有 API

---

**最后更新**: 2026-06-08  
**负责人**: LingBase AI Team
