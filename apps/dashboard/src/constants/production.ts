export type LaunchCheckStatus = "ready" | "warning" | "blocked";

export const launchStatusLabel: Record<LaunchCheckStatus, string> = {
  ready: "可上线",
  warning: "可内测，需跟进",
  blocked: "不建议上线"
};
import type { RuntimeStatusResponse } from "@lingbase/shared";

export type LaunchApprovalStatus = "go" | "review" | "no-go";

export interface LaunchCheck {
  id: string;
  label: string;
  status: LaunchCheckStatus;
  scope: string;
  summary: string;
  detail: string;
  nextAction: string;
  envKeys?: string[];
  verifyCommand?: string;
  actionPanel?: string;
  actionLabel?: string;
}

export const launchCheckStatusLabel: Record<LaunchCheckStatus, string> = {
  ready: "已就绪",
  warning: "建议修复",
  blocked: "阻塞"
};

export const launchApprovalStatusLabel: Record<LaunchApprovalStatus, string> = {
  go: "GO",
  review: "待审批",
  "no-go": "NO-GO"
};

export interface ProductionHandoffEnvGroup {
  title: string;
  ownerRole: string;
  envKeys: string[];
  note: string;
  verifyCommand: string;
}

export const productionHandoffEnvGroups: ProductionHandoffEnvGroup[] = [
  {
    title: "运行与控制面",
    ownerRole: "运维 / 安全",
    envKeys: [
      "LINGBASE_ENV", "LINGBASE_PUBLIC_API_URL", "LINGBASE_PUBLIC_SITE_URL",
      "DATABASE_URL", "API_KEY_PEPPER", "JWT_SECRET",
      "LINGBASE_CONTROL_PLANE_TOKEN", "PUBLIC_SIGNUP_ENABLED"
    ],
    note: "先保证生产入口、数据库、密钥哈希、会话签名和控制面保护就绪。",
    verifyCommand: "npm run test:runtime-status"
  },
  {
    title: "认证通知与限流",
    ownerRole: "产品 / 运维",
    envKeys: [
      "AUTH_RETURN_TEST_TOKENS", "AUTH_DELIVERY_PROVIDER",
      "AUTH_DELIVERY_WEBHOOK_URL", "AUTH_DELIVERY_WEBHOOK_SECRET",
      "AUTH_SMTP_HOST", "AUTH_SMTP_USER", "AUTH_SMTP_PASSWORD",
      "AUTH_EMAIL_FROM", "REDIS_URL"
    ],
    note: "生产不能返回测试 token，找回密码和验证通知必须走 webhook 或 SMTP。",
    verifyCommand: "npm run test:auth-webhook"
  },
  {
    title: "短信、AI 与收款",
    ownerRole: "服务商 / 财务 / 运维",
    envKeys: [
      "SMS_PROVIDER", "SMS_WEBHOOK_URL", "SMS_WEBHOOK_SECRET",
      "TENCENT_CLOUD_SECRET_ID", "TENCENT_CLOUD_SECRET_KEY",
      "AI_RELAY_PROVIDER", "AI_RELAY_BASE_URL", "AI_RELAY_API_KEY",
      "ALIPAY_APP_ID", "ALIPAY_PRIVATE_KEY", "ALIPAY_PUBLIC_KEY",
      "WECHAT_MCH_ID", "WECHAT_APP_ID", "WECHAT_API_V3_KEY"
    ],
    note: "不在首批范围的能力要明确关闭，避免销售和交付口径误承诺。",
    verifyCommand: "npm run test:commercial-readiness"
  },
  {
    title: "对象存储与开发工坊",
    ownerRole: "运维 / 工程",
    envKeys: [
      "STORAGE_PROVIDER", "S3_ENDPOINT", "S3_SIGNED_URL_ENDPOINT",
      "S3_REGION", "S3_ACCESS_KEY", "S3_SECRET_KEY", "S3_BUCKET",
      "FORGE_RUNNER_ENABLED", "FORGE_RUNNER_REPOSITORY_ROOT",
      "FORGE_RUNNER_WORKSPACE_ROOT", "FORGE_WRITEBACK_ALLOWED_PATH_PREFIXES",
      "FORGE_WRITEBACK_REQUIRED_COMMANDS", "FORGE_WRITEBACK_REQUIRED_BRANCH"
    ],
    note: "文件上传要用真实对象存储，开发工坊写回只能在路径、命令和分支策略批准后开启。",
    verifyCommand: "npm run test:commercial-readiness"
  }
];

export const productionHandoffCommands = [
  "npm run write:production-env-handoff", "npm run test:runtime-status",
  "npm run test:redis-rate-limit", "npm run test:auth-webhook",
  "npm run test:sms-webhook", "npm run test:ai-relay",
  "npm run test:billing-checkout", "npm run test:commercial-readiness",
  "npm run check:commercial-go-live", "npm run write:commercial-launch-package"
];

export const productionFinalCheckCommands = [
  "npm run write:production-env-handoff", "npm run write:commercial-approval-template",
  "npm run check:commercial-approvals",
  "npm run check:commercial-go-live -- --env-file=commercial-approval.env",
  "npm run write:commercial-go-live-report", "npm run write:commercial-launch-package"
];

export const productionHandoffSecretRules = [
  "交接包只放变量名、占位值、负责人和验证命令。",
  "真实数据库连接串、API Key、支付私钥、短信密钥、AI 上游密钥只进批准的密钥管理系统。",
  "对客户交付时只共享密钥项名称、部署平台配置名或证据链接，不在聊天和文档里粘贴原值。"
];

export const productionEnvSecretKeys = new Set([
  "DATABASE_URL", "API_KEY_PEPPER", "JWT_SECRET",
  "LINGBASE_CONTROL_PLANE_TOKEN", "AUTH_DELIVERY_WEBHOOK_SECRET",
  "AUTH_SMTP_PASSWORD", "REDIS_URL", "SMS_WEBHOOK_SECRET",
  "TENCENT_CLOUD_SECRET_ID", "TENCENT_CLOUD_SECRET_KEY",
  "AI_RELAY_API_KEY", "ALIPAY_PRIVATE_KEY", "ALIPAY_PUBLIC_KEY",
  "WECHAT_API_V3_KEY", "S3_ACCESS_KEY", "S3_SECRET_KEY"
]);

export const productionEnvSafeDefaults: Record<string, string> = {
  LINGBASE_ENV: "production",
  LINGBASE_PUBLIC_API_URL: "https://api.basevora.example.com",
  LINGBASE_PUBLIC_SITE_URL: "https://app.basevora.example.com",
  PUBLIC_SIGNUP_ENABLED: "false",
  AUTH_RETURN_TEST_TOKENS: "false",
  AUTH_DELIVERY_PROVIDER: "webhook",
  SMS_PROVIDER: "none",
  AI_RELAY_PROVIDER: "openai-compatible",
  STORAGE_PROVIDER: "s3",
  FORGE_RUNNER_ENABLED: "false",
  FORGE_WRITEBACK_ALLOWED_PATH_PREFIXES: "apps/,packages/,scripts/",
  FORGE_WRITEBACK_REQUIRED_COMMANDS: "npm run typecheck --workspace @lingbase/dashboard && npm run test:runtime-status",
  FORGE_WRITEBACK_REQUIRED_BRANCH: "main"
};

export function uniqueLaunchEnvKeys(checks: LaunchCheck[]) {
  return Array.from(new Set(checks.flatMap((c) => c.envKeys ?? [])));
}

export function productionEnvPlaceholder(key: string): string {
  if (key in productionEnvSafeDefaults) return productionEnvSafeDefaults[key] ?? '';
  if (productionEnvSecretKeys.has(key)) return "REPLACE_IN_SECRET_MANAGER";
  if (key.endsWith("_URL") || key.endsWith("_ENDPOINT")) return "https://example.com";
  if (key.includes("REGION")) return "ap-guangzhou";
  if (key.includes("BUCKET")) return "basevora-production";
  return "REPLACE_WITH_PRODUCTION_VALUE";
}
export function buildProductionEnvTemplateText(): string {
  return [
    "# Basevora production env template",
    "# Paste only placeholders here. Put real secrets in the approved secret manager.",
    "",
    ...productionHandoffEnvGroups.flatMap((g) => [
      `# ${g.title} | ${g.ownerRole}`,
      ...g.envKeys.map((key) => `${key}=${productionEnvPlaceholder(key)}`),
      ""
    ])
  ].join("\n");
}

export function buildProductionFinalCheckText(): string {
  return [
    "# Basevora production final check",
    "",
    "1. 把真实值填入批准的密钥管理系统或部署平台，不要填进聊天和仓库。",
    "2. 如果需要本地终检，只创建未提交的 `commercial-approval.env`。",
    "3. 按顺序运行以下命令，并把报告链接填回审批材料。",
    "",
    ...productionFinalCheckCommands.map((c) => c)
  ].join("\n");
}
