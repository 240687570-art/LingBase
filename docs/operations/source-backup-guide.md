# LingBase 源码与交接材料备份指南

更新时间：2026-05-17

用途：

- 让后续运营、AI 员工、外包同事或新账号知道如何备份 LingBase。
- 备份内容以源码、文档、验证记录和非敏感交接材料为主。
- 不要求接手者理解服务商技术字段。

## 备份原则

- 先备份源码和文档，再考虑运行环境。
- 备份包不得包含真实密钥、客户数据、账号密码或生产环境配置。
- 每次重要阶段完成后，至少保留一份压缩包和一份 Git 提交记录。
- 备份包名称必须带日期，方便回滚和追踪。

## 推荐备份位置

本机推荐目录：

```txt
D:\代码\LingBase-backups
```

推荐命名：

```txt
lingbase-source-2026-05-17.zip
lingbase-handover-2026-05-17.zip
```

如果以后有企业客户或团队协作，可以再由创始人决定是否放到公司网盘、私有 Git、NAS 或对象存储。

## 需要备份的内容

必须备份：

- `apps`
- `packages`
- `scripts`
- `infra`
- `docs`
- `README.md`
- `HANDOVER.md`
- `AI_ORG.md`
- `PRODUCT_SPEC.md`
- `ROADMAP.md`
- `ARCHITECTURE.md`
- `OPERATIONS.md`
- `package.json`
- `package-lock.json`
- `.env.example`
- `.editorconfig`
- `.gitignore`
- `tsconfig.base.json`

建议额外备份：

- `ai-team-workorders.md`
- `docs/operations/verification-log.md`
- `docs/management/plain-language-handover.md`
- `docs/operations/source-backup-guide.md`

不要备份进交接压缩包：

- `node_modules`
- `.git`
- `.codex-logs`
- `.env`
- `deployment.env`
- 任何真实密钥、客户数据或账号密码文件。

## PowerShell 备份命令

在 `D:\代码\LingBase` 目录执行：

```powershell
$date = Get-Date -Format "yyyy-MM-dd-HHmm"
$backupRoot = "D:\代码\LingBase-backups"
$tempRoot = Join-Path $backupRoot "lingbase-source-$date"
$zipPath = Join-Path $backupRoot "lingbase-source-$date.zip"
New-Item -ItemType Directory -Force -Path $backupRoot | Out-Null
New-Item -ItemType Directory -Force -Path $tempRoot | Out-Null
$items = @(
  "apps",
  "packages",
  "scripts",
  "infra",
  "docs",
  "README.md",
  "HANDOVER.md",
  "AI_ORG.md",
  "PRODUCT_SPEC.md",
  "ROADMAP.md",
  "ARCHITECTURE.md",
  "OPERATIONS.md",
  "package.json",
  "package-lock.json",
  ".env.example",
  ".editorconfig",
  ".gitignore",
  "tsconfig.base.json",
  "ai-team-workorders.md"
)
foreach ($item in $items) {
  Copy-Item -LiteralPath $item -Destination $tempRoot -Recurse -Force
}
Compress-Archive -Path (Join-Path $tempRoot "*") -DestinationPath $zipPath -Force
Write-Output $zipPath
```

生成后检查：

```powershell
Get-ChildItem "D:\代码\LingBase-backups"
```

## Git 备份方式

如果接手方懂 Git，可以用提交记录作为主备份。

查看当前状态：

```bash
git status --short
git log -5 --oneline
```

每次交接前至少确认：

- 工作树是干净的。
- 最新 commit 信息能说明做了什么。
- `docs/operations/verification-log.md` 已记录验证结果。

不要在未经创始人批准的情况下推送到公开 GitHub。

## 非敏感私有部署交接包

如果需要给客户、实施伙伴或新 AI 员工一个部署交接包，可以运行：

```bash
npm run write:deployment-package
```

它会生成不含真实密钥的交接材料。生成后仍需人工检查，不要把真实 `.env` 或客户数据放进去。

相关文档：

- `docs/operations/private-deployment-checklist.md`
- `docs/operations/backup-restore-plan.md`
- `docs/operations/maintenance-plan.md`

## 接手人检查清单

收到备份后，接手人先检查：

- 能看到 `README.md`。
- 能看到 `docs/management/plain-language-handover.md`。
- 能看到 `docs/operations/source-backup-guide.md`。
- 能看到 `docs/operations/verification-log.md`。
- 压缩包里没有 `.env`、真实密钥、客户数据。
- 可以执行 `npm install`。
- 可以执行 `npm run typecheck`。
- 可以启动 API 和 Dashboard。

## 恢复到新机器的大致流程

1. 解压源码备份到新目录。
2. 安装 Node.js 20 或更高版本。
3. 在项目目录执行 `npm install`。
4. 执行 `npm run typecheck`。
5. 执行 `npm run build`。
6. 启动 API：`npm run dev:api`。
7. 启动 Dashboard：`npm run dev:dashboard`。
8. 打开 `http://localhost:4301`，进入 `AI 总控台`。
9. 阅读 `docs/operations/verification-log.md`，确认最近进度。

## 责任分工

- 创始人：决定备份保存位置、对外共享对象和公开仓库策略。
- Reliability Operator：执行备份、检查敏感信息、更新验证日志。
- Engineering Lead：保证源码可构建、测试可跑、提交清晰。
- Product Operator：保证中文交接说明能被非技术人员理解。
- Growth Operator：保证运营材料、演示脚本、客户访谈材料可继续使用。

## 本次交接包最低标准

一次合格的 LingBase 交接至少包含：

- 最新源码。
- 最新文档。
- 中文接手总览。
- 源码备份指南。
- 验证日志。
- 最近 Git 提交哈希。
- 当前阻塞项说明。
- 创始人审批边界。
