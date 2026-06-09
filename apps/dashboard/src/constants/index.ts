import type { Panel } from "../types";

export const apiUrl = import.meta.env.VITE_LINGBASE_API_URL ?? "http://localhost:4300";

export const platformSessionStorageKey = "basevora_platform_session";
export const firstRunGuideStorageKey = "basevora_first_run_guide_dismissed";
export const forgeRunHistoryStorageKey = "basevora_forge_run_history";
export const legacyCodexRunHistoryStorageKey = "basevora_codex_run_history";
export const forgeCodeDraftStorageKey = "basevora_forge_code_draft";
export const forgeCodePathStorageKey = "basevora_forge_code_path";

export const launchStatusLabel = {
  ready: "可上线",
  warning: "可内测，需跟进",
  blocked: "不建议上线"
};

export const launchCheckStatusLabel = {
  ready: "已就绪",
  warning: "建议修复",
  blocked: "阻塞"
};

export const launchApprovalStatusLabel = {
  go: "GO",
  review: "待审批",
  "no-go": "NO-GO"
};

export const productionHandoffCommands = [
  "npm run write:production-env-handoff",
  "npm run test:runtime-status",
  "npm run test:redis-rate-limit",
  "npm run test:auth-webhook",
  "npm run test:sms-webhook",
  "npm run test:ai-relay",
  "npm run test:billing-checkout",
  "npm run test:commercial-readiness",
  "npm run check:commercial-go-live",
  "npm run write:commercial-launch-package"
];

export const productionFinalCheckCommands = [
  "npm run write:production-env-handoff",
  "npm run write:commercial-approval-template",
  "npm run check:commercial-approvals",
  "npm run check:commercial-go-live -- --env-file=commercial-approval.env",
  "npm run write:commercial-go-live-report",
  "npm run write:commercial-launch-package"
];

export const productionHandoffSecretRules = [
  "交接包只放变量名、占位值、负责人和验证命令。",
  "真实数据库连接串、API Key、支付私钥、短信密钥、AI 上游密钥只进批准的密钥管理系统。",
  "对客户交付时只共享密钥项名称、部署平台配置名或证据链接，不在聊天和文档里粘贴原值。"
];

export const productionEnvSecretKeys = new Set([
  "DATABASE_URL",
  "API_KEY_PEPPER",
  "JWT_SECRET",
  "LINGBASE_CONTROL_PLANE_TOKEN",
  "AUTH_DELIVERY_WEBHOOK_SECRET",
  "AUTH_SMTP_PASSWORD",
  "REDIS_URL",
  "SMS_WEBHOOK_SECRET",
  "TENCENT_CLOUD_SECRET_ID",
  "TENCENT_CLOUD_SECRET_KEY",
  "AI_RELAY_API_KEY",
  "ALIPAY_PRIVATE_KEY",
  "ALIPAY_PUBLIC_KEY",
  "WECHAT_API_V3_KEY",
  "S3_ACCESS_KEY",
  "S3_SECRET_KEY"
]);

export const productionEnvSafeDefaults = {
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

export { chinaAppTemplates, chinaAppTemplateSeedRows } from "./templates";
