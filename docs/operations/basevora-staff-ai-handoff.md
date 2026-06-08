# Basevora 员工和 AI 接手说明

更新时间：2026-06-05 20:16 CST

用途：

- 给后续员工、AI 助手、外包工程师或运维接手 Basevora 当前生产环境。
- 说明当前商用状态、备份位置、恢复路径、验证命令和接手边界。
- 本文不包含真实密钥、数据库连接串、支付私钥或客户数据。

## 当前生产状态

生产域名：

- https://basevora.tokenaicloud.com

生产服务器：

- `/opt/lingbase`
- Docker Compose 入口：`/opt/lingbase/infra/production/docker-compose.yml`
- 真实生产环境变量：`/opt/lingbase/infra/production/.env.production`

当前业务状态：

- Basevora 工作台已部署。
- 开放注册已开启：`PUBLIC_SIGNUP_ENABLED=true`
- 试点申请和公开线索入口保持关闭：`PUBLIC_PILOT_LEADS_ENABLED=false`
- 普通用户注册后为 `role=user`、`plan=free`
- 免费账号当前项目额度为 2 个项目。
- 新用户注册登录后，首页会直接显示“创建第一个项目”。
- 创建首个项目后会自动生成默认服务端 API 密钥，并在首页展示一次性复制框。
- 普通用户不显示 `商用线索`、`AI 总控台`、`试点申请` 等内部入口。
- `/v0/platform/signup` 已有基础注册限流，使用 Redis 滑动窗口。
- API 在 Nginx 后面运行，Fastify 已开启 `trustProxy`，限流按真实客户端 IP 识别。

当前生产能力：

- Postgres：运行中
- Redis：运行中，用于限流
- MinIO：运行中
- API：运行中
- Dashboard：运行中
- Nginx：运行中
- AI Relay：已配置
- 支付：支付宝已配置，微信支付未配置
- Auth 邮件：SMTP 已配置
- SMS：腾讯云短信已配置

## 最新接手备份

服务器上的最新 handoff 备份目录：

```txt
/opt/lingbase/backups/handoff/20260605T121647Z
```

目录内容：

- `basevora-production-code-20260605T121647Z.tar.gz`
- `basevora-postgres-20260605T121647Z.sql.gz`
- `basevora-config-manifest-20260605T121647Z.txt`
- `basevora-runtime-status-20260605T121647Z.json`
- `basevora-compose-ps-20260605T121647Z.txt`
- `SHA256SUMS`

说明：

- 代码快照不包含 `node_modules`、`dist`、`.git`、生产 `.env`、短信本地密钥、Nginx htpasswd、日志和备份目录。
- 数据库 dump 包含生产数据库内容，按真实生产数据保护。
- config manifest 只包含变量名和 `<set>` 标记，不包含真实密钥。
- `SHA256SUMS` 用于校验备份文件没有损坏。

校验备份：

```bash
cd /opt/lingbase/backups/handoff/20260605T121647Z
sha256sum -c SHA256SUMS
```

## 恢复流程

恢复前原则：

- 先确认恢复目标是生产服务器、临时演练服务器，还是员工本地环境。
- 生产恢复前必须通知负责人。
- 不要把真实 `.env.production`、数据库 dump 或客户数据提交到 Git。
- 恢复数据库前，先给当前数据库再做一次备份。

恢复代码到生产目录：

```bash
cd /opt/lingbase
mkdir -p /opt/lingbase/backups/restore-preflight
tar -czf /opt/lingbase/backups/restore-preflight/code-before-restore-$(date +%Y%m%d-%H%M%S).tar.gz \
  --exclude='*/node_modules/*' \
  --exclude='*/dist/*' \
  --exclude='.git' \
  --exclude='infra/production/.env.production' \
  --exclude='infra/production/.env.sms.local' \
  --exclude='infra/production/nginx/.htpasswd' \
  apps packages infra scripts docs package.json package-lock.json tsconfig.base.json .dockerignore .env.example

tar -xzf /opt/lingbase/backups/handoff/20260605T121647Z/basevora-production-code-20260605T121647Z.tar.gz -C /opt/lingbase
docker compose --env-file infra/production/.env.production -f infra/production/docker-compose.yml up -d --build
```

恢复数据库到生产 Postgres：

```bash
cd /opt/lingbase
docker exec lingbase-postgres pg_dump -U lingbase -d lingbase | gzip > /opt/lingbase/backups/restore-preflight/postgres-before-restore-$(date +%Y%m%d-%H%M%S).sql.gz

gunzip -c /opt/lingbase/backups/handoff/20260605T121647Z/basevora-postgres-20260605T121647Z.sql.gz \
  | docker exec -i lingbase-postgres psql -U lingbase -d lingbase
```

恢复后检查：

```bash
cd /opt/lingbase
docker compose --env-file infra/production/.env.production -f infra/production/docker-compose.yml ps
curl -fsS https://basevora.tokenaicloud.com/api/v0/runtime/status
```

## 接手后的第一组检查

本地仓库：

```powershell
cd D:\代码\LingBase
git status --short
npm run typecheck --workspace @lingbase/dashboard
npm run build --workspace @lingbase/dashboard
npm test --workspace @lingbase/api -- routes-control-plane
```

生产服务器：

```bash
cd /opt/lingbase
docker compose --env-file infra/production/.env.production -f infra/production/docker-compose.yml ps
docker exec lingbase-api node -e "fetch('http://127.0.0.1:4300/v0/runtime/status').then(r=>r.json()).then(j=>console.log(JSON.stringify(j.data ?? j,null,2)))"
```

浏览器验收：

- 打开 https://basevora.tokenaicloud.com
- 未登录状态应看到“创建或登录 Basevora 账号”
- 应有登录表单和创建账号表单
- 不应看到试点申请、商用线索、AI 总控台
- 注册新账号后应进入工作台
- 没有项目时应看到“创建第一个项目”
- 创建项目后应看到默认 API 密钥一次性复制框

测试账号规则：

- 测试邮箱建议使用 `codex-...@basevora.test`
- 测试结束后清理测试账号和项目
- 清理示例：

```sql
WITH doomed_accounts AS (
  SELECT id
  FROM lingbase_control.platform_accounts
  WHERE email LIKE 'codex-%@basevora.test'
)
DELETE FROM lingbase_control.projects
WHERE owner_account_id IN (SELECT id FROM doomed_accounts);

DELETE FROM lingbase_control.platform_accounts
WHERE email LIKE 'codex-%@basevora.test';
```

## 已验证事项

2026-06-05 已完成：

- 生产开放注册部署。
- 试点申请入口保持关闭。
- 普通用户内部入口隐藏。
- 注册、登录、首项目创建、默认 API 密钥复制框全链路浏览器验证通过。
- `/v0/platform/signup` 空请求返回 `400`，说明不是关闭状态的 `403`。
- Redis 限流在线。
- API 相关测试 112 个通过。
- Dashboard typecheck 通过。
- Dashboard build 通过。
- 临时测试账号和项目已清理，剩余 0。

## 接手边界

后续 AI 或员工可以直接做：

- 修 UI 文案和新手引导。
- 补测试和 smoke 脚本。
- 做注册后运营监控、错误提示和日志报表。
- 做邮件验证、找回密码用户侧闭环。
- 做备份演练和恢复演练。

需要负责人确认后再做：

- 关闭或改变开放注册策略。
- 修改生产域名、ICP、支付、短信、邮件发送主体。
- 删除生产数据。
- 暴露公开营销入口或试点申请表。
- 改真实密钥、支付私钥、数据库连接串。
- 发布到新的 GitHub 远程或把生产备份转移给第三方。

## 下一步建议

优先级最高：

- 做邮箱验证和找回密码的完整用户侧闭环。
- 为开放注册增加注册趋势、失败率、重复邮箱、429 限流命中监控。
- 做一次数据库恢复演练，只在临时环境演练，不直接覆盖生产。
- 把 handoff 备份同步到第二位置，例如对象存储或离线加密盘。

已知技术提醒：

- Dashboard 构建时 Vite 会提示单个 JS chunk 超过 500 kB，目前不阻塞上线，后续可做路由级 code splitting。
- 生产 `.env.production` 不在代码备份里，需要由负责人或运维通过服务器密钥管理方式交接。
