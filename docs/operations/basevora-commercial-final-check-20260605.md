# Basevora 商用最终检查记录

日期：2026-06-05
域名：https://basevora.tokenaicloud.com
结论：可进入受控商用使用。当前是开放注册状态，但不做公开推广。

## 本次处理

- 保持 `PUBLIC_SIGNUP_ENABLED=true`，普通用户可以直接注册。
- 保持 `PUBLIC_PILOT_LEADS_ENABLED=false`，公开试点/申请入口继续关闭。
- 旧 `/site/` 公开页面统一重定向到商用控制台首页。
- `robots.txt` 不再允许 `/site/`，`sitemap.xml` 只保留控制台首页。
- Dashboard 发布文案移除旧的“商用线索 / AI 总控台 / 已确认客户登录”等普通用户不应看到的表达。
- 首次注册后用户可以登录、创建第一个项目，并进入真实项目工作区。

## 已通过检查

- `npm run typecheck`
- `npm run build`
- `npm run test`
- Dashboard 单独 typecheck/build
- 生产容器全部运行：API、Dashboard、Nginx、Postgres、Redis、MinIO。
- 生产 runtime 状态正常：
  - 开放注册：开启
  - 邮箱：SMTP 已配置
  - 短信：腾讯云已配置
  - AI 中转：TokenAI 已配置
  - 支付：支付宝已配置
  - 限流：Redis 已配置
- `/site/apply.html` 已 302 跳转到首页。
- 生产 JS bundle 扫描结果：
  - 保留：注册、登录、创建第一个项目、默认 API 密钥已生成
  - 禁用词命中：0
- UI 修复追加检查：
  - 登录/注册首屏改为双栏商用工作台布局。
  - 桌面 1137 x 803 视口无横向溢出，页面高度等于视口高度。
  - 移动端 390 x 844 视口无横向溢出，表单按单列顺序展示。
  - 生产 bundle 包含 `创建账号，进入项目工作台`、`登录或创建账号`、`tokens / 月`，旧禁用词命中为 0。
- API 真实用户链路通过：
  - 公开注册：201
  - 登录：200
  - 创建项目：201
  - 项目列表：可见新项目
- 临时测试账号与项目已清理，剩余数量为 0。

## 已知提醒

- Vite 构建提示单个 JS chunk 超过 500 kB，暂不阻断上线，后续可做路由级拆包。
- Forge isolated runner 当前关闭，普通用户商用路径不依赖它；如要开放在线代码执行/写回能力，需要单独做沙盒和权限验收。
- 本机 headless Chrome 访问生产域名时出现导航超时，但 `curl`、API、静态资源、生产 bundle 扫描和接口链路均通过；建议上线后用真实用户浏览器再做人工点验。

## 接手建议

1. 先不要公开投放或 SEO 推广，先用真实客户/内部账号跑商用链路。
2. 每次部署后检查 `/api/v0/runtime/status`、`/site/apply.html`、生产 JS bundle 禁用词。
3. 首批用户注册后观察注册失败率、重复邮箱、429 限流、SMTP 送达和项目创建失败。
4. 备份交接目录以服务器 `/opt/lingbase/backups/handoff/latest` 为准。
