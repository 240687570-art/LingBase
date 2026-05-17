# LingBase 中文接手总览

更新时间：2026-05-17

用途：

- 给创始人、运营负责人、新 AI 员工、外包同事或新账号快速接手。
- 不要求先理解云服务商、数据库字段、接口参数或底层技术。
- 先看这份，再按需打开具体代码和运营文档。

## 一句话说明

LingBase 是面向中国开发者和中小企业的 AI 原生后端平台。它希望把项目后端常见能力做成一个可视化、可私有部署、可由 AI 员工持续维护的平台，包括项目、数据表、用户认证、文件存储、API、SDK、AI 建表、运行总控台和交接材料。

## 当前阶段

当前是本地 V0 验证阶段：

- 可以在本机运行 API 和 Dashboard。
- Dashboard 已有中国场景模板、AI 总控台、运行状态、演示准备清单。
- AI 总控台能显示 AI 员工、当前队列、阻塞项、验证结果和下一步建议。
- 私有部署、备份、交接包已有非敏感文档和生成脚本。
- 真正上线、购买云服务、绑定域名、短信签名、邮件发信、ICP、客户数据接入，都需要创始人批准。

## 谁负责什么

- 创始人：方向、商业模式、公开承诺、价格、客户、合规、资金和账号审批。
- Engineering Lead：代码、API、Dashboard、SDK、测试和提交。
- Reliability Operator：运行状态、部署检查、备份恢复、交接包、验证日志。
- Product Operator：中国市场场景、产品体验、模板、客户流程。
- Growth Operator：运营内容、演示脚本、客户访谈、合作伙伴材料。

接手时先看 Dashboard 的 `AI 总控台`，再看本文件。

## 项目文件在哪里

项目根目录：

```txt
D:\代码\LingBase
```

最重要的入口：

- `README.md`：项目介绍和本地启动。
- `HANDOVER.md`：历史完整交接说明。
- `docs/management/plain-language-handover.md`：当前这份中文接手总览。
- `docs/operations/source-backup-guide.md`：源码和交接材料备份指南。
- `docs/operations/verification-log.md`：每次推进做了什么、跑了什么验证。
- `docs/management/ai-team-operating-system.md`：AI 员工如何工作。
- `docs/product/conversation-notes.md`：早期战略和对话备忘。

代码目录：

- `apps/api`：后端 API 和 AI 总控台状态数据。
- `apps/dashboard`：网页控制台。
- `packages/shared`：前后端共用的数据结构。
- `packages/sdk-js`：给开发者使用的 JS/TS SDK。
- `packages/ai-engine`：AI 建表和提示辅助能力。
- `scripts`：本地检查、交接包、备份清单等脚本。
- `infra`：本地或私有部署相关配置。

## 本地怎么打开

先安装依赖：

```bash
npm install
```

启动 API：

```bash
npm run dev:api
```

启动 Dashboard：

```bash
npm run dev:dashboard
```

浏览器打开：

- API：`http://localhost:4300`
- Dashboard：`http://localhost:4301`

运营或新 AI 员工重点看 Dashboard 里的 `AI 总控台`。

## 每次接手先做什么

1. 打开项目目录 `D:\代码\LingBase`。
2. 查看是否有人改过代码：

```bash
git status --short
```

3. 打开 `docs/operations/verification-log.md` 看最近一次完成事项。
4. 打开 Dashboard 的 `AI 总控台` 看下一步建议和阻塞项。
5. 如果只是继续本地代码、文档、测试、运营材料，可以继续推进。
6. 如果涉及账号、密钥、客户数据、云服务、花钱、域名、ICP备案、短信、邮件、公开发布，必须找创始人确认。

## 日常验证怎么跑

常用验证：

```bash
npm run typecheck
npm run build
npm test
```

如果只改 Dashboard：

```bash
npm run typecheck --workspace @lingbase/dashboard
npm run build --workspace @lingbase/dashboard
```

如果只改 API 或 AI 总控台状态：

```bash
npm run typecheck --workspace @lingbase/api
npm test -- --test-reporter=spec apps/api/src/automation-status.test.ts
```

检查 API 是否还活着：

```powershell
Invoke-WebRequest -UseBasicParsing http://localhost:4300/v0/automation/status -TimeoutSec 5
```

验证结果必须写进 `docs/operations/verification-log.md`。

## 运营接手看什么

运营不需要先看代码，先看这些：

- `docs/business/business-model.md`：商业模式。
- `docs/business/pricing-draft.md`：价格草案。
- `docs/business/enterprise-offer.md`：企业交付包。
- `docs/growth/launch-plan.md`：启动计划。
- `docs/growth/builder-demo-script.md`：演示脚本。
- `docs/growth/content-calendar.md`：内容计划。
- `docs/business/private-deployment-discovery.md`：客户访谈问题。

运营可以推进：

- 客户访谈问题。
- 演示话术。
- 中国市场模板说明。
- 社群和内容计划。
- 合作伙伴材料草案。

运营不能擅自推进：

- 对外价格承诺。
- SLA、合规、隐私、数据安全承诺。
- 域名、备案、云账号、短信签名、邮件发信。
- 使用真实客户数据。

## AI 员工接手看什么

AI 员工接手顺序：

1. `docs/management/plain-language-handover.md`
2. `docs/management/ai-team-operating-system.md`
3. `ai-team-workorders.md`
4. `docs/operations/verification-log.md`
5. Dashboard 的 `AI 总控台`

AI 员工可以自动执行：

- 本地代码修改。
- 文档和运营材料更新。
- 测试、构建、验证。
- 非敏感交接包生成。
- Git 提交。

AI 员工必须暂停并请求创始人配合：

- 需要账号、密码、API Key、客户数据、云服务、域名、备案、短信、邮件、支付。
- 需要删除、迁移或覆盖重要数据。
- 需要公开发布或承诺客户。

## 代码交接不要交什么

不要把下面内容放进交接包、聊天、文档或公开仓库：

- `.env` 或真实环境变量文件。
- API Key、数据库密码、短信密钥、邮件密码、私钥。
- 客户数据、手机号、邮箱、订单、合同。
- 云账号登录信息。
- 本地 `node_modules`。
- 本地 `.git` 内部目录，除非接收方明确要完整 Git 仓库。
- `.codex-logs` 中可能含本地运行记录的临时文件。

可以交：

- 源码。
- 文档。
- `.env.example`。
- 生成的非敏感交接报告。
- 测试结果和验证日志。

## 目前主要阻塞

- Docker 环境未确认，完整 Postgres、Redis、MinIO 端到端验证可能受限。
- 真实邮件或短信服务未接入，需要账号和发信资质。
- 公开定位、价格、合规、域名和备案需要创始人决策。

## 交接完成标准

接手方能做到以下事情，就算交接合格：

- 知道 LingBase 是什么，当前做到哪一步。
- 能找到项目目录和关键文档。
- 能启动 API 和 Dashboard。
- 能打开 AI 总控台查看下一步。
- 能跑基本验证命令。
- 知道哪些事情可以自动推进，哪些必须找创始人。
- 知道如何备份源码和非敏感交接材料。
