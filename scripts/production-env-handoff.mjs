import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const DEFAULT_OUTPUT_DIR = "outputs/production-env-handoff";

const unsafePatterns = [
  { label: "OpenAI-style project key", pattern: /sk-proj-[A-Za-z0-9_-]{16,}/ },
  { label: "OpenAI-style secret key", pattern: /sk-[A-Za-z0-9_-]{24,}/ },
  { label: "private key block", pattern: /-----BEGIN [A-Z ]*PRIVATE KEY-----/ },
  { label: "AWS access key", pattern: /AKIA[0-9A-Z]{16}/ },
  { label: "LingBase raw API key", pattern: /lb_secret_[A-Za-z0-9_-]+/ },
  { label: "test fixture secret", pattern: /super-secret/i }
];

const verificationCommands = [
  {
    command: "npm run test:runtime-status",
    purpose: "Verify API runtime posture, control-plane protection, Auth delivery, SMS, AI relay, billing, Redis, and Forge policy flags."
  },
  {
    command: "npm run test:redis-rate-limit",
    purpose: "Verify Redis-backed distributed rate limiting before multi-instance or public deployment."
  },
  {
    command: "npm run test:auth-webhook",
    purpose: "Verify password reset and email verification tokens are delivered through the configured Auth webhook."
  },
  {
    command: "npm run test:sms-webhook",
    purpose: "Verify SMS codes are delivered through the configured SMS webhook."
  },
  {
    command: "npm run test:ai-relay",
    purpose: "Verify hosted AI relay routing, rate limits, and usage records."
  },
  {
    command: "npm run test:billing-checkout",
    purpose: "Verify checkout URL generation and signed billing callback handling."
  },
  {
    command: "npm run test:commercial-readiness",
    purpose: "Run the full pre-release commercial readiness gate."
  },
  {
    command: "npm run check:commercial-go-live",
    purpose: "Combine automated readiness with human approval gates into the final GO/NO-GO decision."
  }
];

const envSections = [
  {
    title: "Runtime, Routing, And Control Plane",
    ownerRole: "Ops/Security",
    variables: [
      {
        name: "LINGBASE_ENV",
        example: "production",
        required: true,
        note: "Must not be local for hosted or customer production."
      },
      {
        name: "LINGBASE_API_PORT",
        example: "4300",
        required: false,
        note: "API listen port when the platform does not inject one."
      },
      {
        name: "LINGBASE_API_HOST",
        example: "0.0.0.0",
        required: false,
        note: "API bind host for container or VM runtime."
      },
      {
        name: "LINGBASE_PUBLIC_API_URL",
        example: "https://api.basevora.example.com",
        required: true,
        note: "Public API URL used by smoke tests, docs, and customer handoff."
      },
      {
        name: "LINGBASE_PUBLIC_SITE_URL",
        example: "https://app.basevora.example.com",
        required: true,
        note: "Public dashboard URL used by approval gates and customer handoff."
      },
      {
        name: "DATABASE_URL",
        example: "postgres://USER:PASSWORD@HOST:5432/DB",
        required: true,
        secret: true,
        note: "Postgres control-plane connection string."
      },
      {
        name: "API_KEY_PEPPER",
        required: true,
        secret: true,
        note: "Pepper used when hashing project API keys. Never use dev_change_me."
      },
      {
        name: "JWT_SECRET",
        required: true,
        secret: true,
        note: "Auth token signing secret. Never use dev_change_me."
      },
      {
        name: "LINGBASE_CONTROL_PLANE_TOKEN",
        required: true,
        secret: true,
        note: "Protects project, key, and management routes."
      },
      {
        name: "PUBLIC_SIGNUP_ENABLED",
        example: "false",
        required: false,
        note: "Set true only when signup, notification, abuse, and support paths are approved."
      },
      {
        name: "PUBLIC_PILOT_LEADS_ENABLED",
        example: "false",
        required: false,
        note: "Set true only when an external application form is intentionally reopened."
      },
      {
        name: "FREE_PROJECT_LIMIT",
        example: "2",
        required: false,
        note: "Project quota for free platform accounts."
      }
    ]
  },
  {
    title: "Auth Delivery And Rate Limits",
    ownerRole: "Product/Ops",
    variables: [
      {
        name: "AUTH_RETURN_TEST_TOKENS",
        example: "false",
        required: true,
        note: "Must be false outside local development."
      },
      {
        name: "AUTH_DELIVERY_PROVIDER",
        example: "webhook",
        required: true,
        note: "Use webhook or smtp for production. Never use dev-log."
      },
      {
        name: "AUTH_DELIVERY_WEBHOOK_URL",
        example: "https://notify.example.com/basevora/auth",
        required: "when AUTH_DELIVERY_PROVIDER=webhook",
        note: "Customer notification gateway for password reset and email verification."
      },
      {
        name: "AUTH_DELIVERY_WEBHOOK_SECRET",
        required: "when AUTH_DELIVERY_PROVIDER=webhook",
        secret: true,
        note: "Signs Auth delivery webhook events."
      },
      {
        name: "AUTH_DELIVERY_WEBHOOK_MAX_ATTEMPTS",
        example: "3",
        required: false,
        note: "Retry attempts for transient notification gateway failures."
      },
      {
        name: "AUTH_DELIVERY_WEBHOOK_RETRY_DELAY_MS",
        example: "250",
        required: false,
        note: "Delay between Auth delivery webhook retry attempts."
      },
      {
        name: "AUTH_SMTP_HOST",
        example: "smtp.example.com",
        required: "when AUTH_DELIVERY_PROVIDER=smtp",
        note: "SMTP host for Auth email delivery."
      },
      {
        name: "AUTH_SMTP_PORT",
        example: "465",
        required: "when AUTH_DELIVERY_PROVIDER=smtp",
        note: "SMTP port."
      },
      {
        name: "AUTH_SMTP_SECURE",
        example: "true",
        required: "when AUTH_DELIVERY_PROVIDER=smtp",
        note: "Use TLS for SMTP delivery."
      },
      {
        name: "AUTH_SMTP_USER",
        required: "when AUTH_DELIVERY_PROVIDER=smtp",
        secret: true,
        note: "SMTP account username."
      },
      {
        name: "AUTH_SMTP_PASSWORD",
        required: "when AUTH_DELIVERY_PROVIDER=smtp",
        secret: true,
        note: "SMTP account password."
      },
      {
        name: "AUTH_EMAIL_FROM",
        example: "Basevora <noreply@example.com>",
        required: "when AUTH_DELIVERY_PROVIDER=smtp",
        note: "Sender shown to end users."
      },
      {
        name: "AUTH_EMAIL_REPLY_TO",
        example: "support@example.com",
        required: false,
        note: "Optional reply-to mailbox."
      },
      {
        name: "SESSION_TTL_SECONDS",
        example: "604800",
        required: false,
        note: "Session TTL matched to customer security policy."
      },
      {
        name: "AUTH_EMAIL_RATE_LIMIT_MAX",
        example: "8",
        required: false,
        note: "Max Auth email-based requests per rate-limit window."
      },
      {
        name: "AUTH_EMAIL_RATE_LIMIT_WINDOW_MS",
        example: "60000",
        required: false,
        note: "Auth email rate-limit window."
      },
      {
        name: "AUTH_REFRESH_RATE_LIMIT_MAX",
        example: "30",
        required: false,
        note: "Max Auth refresh requests per rate-limit window."
      },
      {
        name: "AUTH_REFRESH_RATE_LIMIT_WINDOW_MS",
        example: "60000",
        required: false,
        note: "Auth refresh rate-limit window."
      },
      {
        name: "REDIS_URL",
        example: "redis://HOST:6379",
        required: true,
        secret: true,
        note: "Distributed rate limit backend for production."
      }
    ]
  },
  {
    title: "SMS, AI Relay, And Billing Providers",
    ownerRole: "Provider/Ops",
    variables: [
      {
        name: "SMS_PROVIDER",
        example: "webhook",
        required: false,
        note: "Use none, webhook, or tencent-cloud according to launch scope."
      },
      {
        name: "SMS_WEBHOOK_URL",
        example: "https://notify.example.com/basevora/sms",
        required: "when SMS_PROVIDER=webhook",
        note: "SMS delivery gateway endpoint."
      },
      {
        name: "SMS_WEBHOOK_SECRET",
        required: "when SMS_PROVIDER=webhook",
        secret: true,
        note: "Signs SMS delivery webhook events."
      },
      {
        name: "TENCENT_CLOUD_SECRET_ID",
        required: "when SMS_PROVIDER=tencent-cloud",
        secret: true,
        note: "Tencent Cloud API secret ID."
      },
      {
        name: "TENCENT_CLOUD_SECRET_KEY",
        required: "when SMS_PROVIDER=tencent-cloud",
        secret: true,
        note: "Tencent Cloud API secret key."
      },
      {
        name: "TENCENT_SMS_REGION",
        example: "ap-guangzhou",
        required: "when SMS_PROVIDER=tencent-cloud",
        note: "Tencent SMS region."
      },
      {
        name: "TENCENT_SMS_SDK_APP_ID",
        required: "when SMS_PROVIDER=tencent-cloud",
        note: "Tencent SMS SDK App ID."
      },
      {
        name: "TENCENT_SMS_SIGN_NAME",
        required: "when SMS_PROVIDER=tencent-cloud",
        note: "Approved SMS signature name."
      },
      {
        name: "TENCENT_SMS_TEMPLATE_ID",
        required: "when SMS_PROVIDER=tencent-cloud",
        note: "Approved SMS template ID."
      },
      {
        name: "AI_RELAY_PROVIDER",
        example: "tokenai",
        required: "when AI is in launch scope",
        note: "Use tokenai for hosted AI relay."
      },
      {
        name: "AI_RELAY_BASE_URL",
        example: "https://api.tokenai.example.com/v1",
        required: "when AI_RELAY_REQUIRED_FOR_HOSTED=true",
        note: "Upstream OpenAI-compatible AI provider URL."
      },
      {
        name: "AI_RELAY_API_KEY",
        required: "when AI_RELAY_REQUIRED_FOR_HOSTED=true",
        secret: true,
        note: "Upstream AI provider key. Server-side only."
      },
      {
        name: "AI_RELAY_MODEL",
        example: "deepseek-chat",
        required: false,
        note: "Default model for examples and smoke tests."
      },
      {
        name: "AI_RELAY_REQUIRED_FOR_HOSTED",
        example: "true",
        required: false,
        note: "Set true when hosted AI capability is promised to controlled hosted customers."
      },
      {
        name: "AI_RELAY_RATE_LIMIT_MAX",
        example: "20",
        required: false,
        note: "Per-window AI relay request limit."
      },
      {
        name: "AI_RELAY_RATE_LIMIT_WINDOW_MS",
        example: "60000",
        required: false,
        note: "AI relay rate-limit window."
      },
      {
        name: "AI_RELAY_FREE_MONTHLY_TOKEN_LIMIT",
        example: "100000",
        required: false,
        note: "Free account monthly AI token allowance."
      },
      {
        name: "ALIPAY_APP_ID",
        required: "when Alipay is in launch scope",
        note: "Alipay app ID."
      },
      {
        name: "ALIPAY_PRIVATE_KEY",
        required: "when Alipay is in launch scope",
        secret: true,
        note: "Alipay application private key. Store only in the secret manager."
      },
      {
        name: "ALIPAY_PUBLIC_KEY",
        required: "when Alipay is in launch scope",
        secret: true,
        note: "Alipay public key for callback verification."
      },
      {
        name: "ALIPAY_NOTIFY_URL",
        example: "https://api.basevora.example.com/v0/billing/webhooks/alipay",
        required: "when Alipay is in launch scope",
        note: "Public callback URL."
      },
      {
        name: "ALIPAY_RETURN_URL",
        example: "https://app.basevora.example.com/billing/return",
        required: false,
        note: "Optional browser return URL after payment."
      },
      {
        name: "ALIPAY_RECONCILE_SECRET",
        required: false,
        secret: true,
        note: "Optional reconciliation secret for internal checks."
      },
      {
        name: "WECHAT_MCH_ID",
        required: "when WeChat Pay is in launch scope",
        note: "WeChat merchant ID."
      },
      {
        name: "WECHAT_APP_ID",
        required: "when WeChat Pay is in launch scope",
        note: "WeChat app ID."
      },
      {
        name: "WECHAT_API_V3_KEY",
        required: "when WeChat Pay is in launch scope",
        secret: true,
        note: "WeChat Pay API v3 key."
      },
      {
        name: "WECHAT_MERCHANT_SERIAL_NO",
        required: "when WeChat Pay is in launch scope",
        note: "WeChat Pay merchant certificate serial number."
      },
      {
        name: "WECHAT_NOTIFY_URL",
        example: "https://api.basevora.example.com/v0/billing/webhooks/wechat",
        required: "when WeChat Pay is in launch scope",
        note: "Public callback URL."
      },
      {
        name: "WECHAT_PAY_PRIVATE_KEY",
        required: "when WeChat Pay is in launch scope unless WECHAT_PAY_PRIVATE_KEY_PATH is used",
        secret: true,
        note: "WeChat Pay private key content. Prefer secret manager injection."
      },
      {
        name: "WECHAT_PAY_PRIVATE_KEY_PATH",
        required: "when private key is mounted as a file",
        secret: true,
        note: "Path to mounted WeChat Pay private key file."
      },
      {
        name: "WECHAT_PLATFORM_PUBLIC_KEY_ID",
        required: "when WeChat Pay callback auto-confirmation is in launch scope",
        note: "WeChat Pay platform public key id used to match notification signatures."
      },
      {
        name: "WECHAT_PLATFORM_PUBLIC_KEY",
        required: "when WeChat Pay callback auto-confirmation is in launch scope unless WECHAT_PLATFORM_PUBLIC_KEY_PATH is used",
        secret: true,
        note: "WeChat Pay platform public key content for API v3 notification verification."
      },
      {
        name: "WECHAT_PLATFORM_PUBLIC_KEY_PATH",
        required: "when platform public key is mounted as a file",
        secret: true,
        note: "Path to mounted WeChat Pay platform public key file."
      },
      {
        name: "WECHAT_PAY_API_BASE_URL",
        example: "http://host.docker.internal:4305",
        required: "only for local rehearsal or mock smoke tests",
        note: "Optional WeChat Pay API base URL override. Leave unset in production so the official WeChat Pay API is used."
      }
    ]
  },
  {
    title: "Object Storage And Forge Writeback",
    ownerRole: "Ops/Engineering",
    variables: [
      {
        name: "STORAGE_PROVIDER",
        example: "oss",
        required: true,
        note: "Use minio, s3, or oss according to the target environment."
      },
      {
        name: "S3_ENDPOINT",
        example: "https://oss-cn-hangzhou.aliyuncs.com",
        required: true,
        note: "S3-compatible object storage endpoint."
      },
      {
        name: "S3_SIGNED_URL_ENDPOINT",
        example: "https://bucket.oss-cn-hangzhou.aliyuncs.com",
        required: "when the server endpoint is internal",
        note: "Public endpoint used in signed URLs."
      },
      {
        name: "S3_REGION",
        example: "cn-hangzhou",
        required: true,
        note: "Storage region. Must not be local for OSS production."
      },
      {
        name: "S3_ACCESS_KEY",
        required: true,
        secret: true,
        note: "Object storage access key."
      },
      {
        name: "S3_SECRET_KEY",
        required: true,
        secret: true,
        note: "Object storage secret key."
      },
      {
        name: "S3_BUCKET",
        example: "basevora-production",
        required: true,
        note: "Object storage bucket."
      },
      {
        name: "S3_FORCE_PATH_STYLE",
        example: "false",
        required: "when STORAGE_PROVIDER=oss",
        note: "Must be false for Alibaba Cloud OSS."
      },
      {
        name: "S3_ENSURE_BUCKET",
        example: "false",
        required: false,
        note: "Let managed production buckets be provisioned explicitly."
      },
      {
        name: "FORGE_RUNNER_ENABLED",
        example: "false",
        required: false,
        note: "Enable only after writeback policy, branch, and required commands are approved."
      },
      {
        name: "FORGE_RUNNER_REPOSITORY_ROOT",
        example: "/srv/basevora/repository",
        required: "when Forge runner is enabled",
        note: "Repository root used by the isolated runner."
      },
      {
        name: "FORGE_RUNNER_WORKSPACE_ROOT",
        example: "/srv/basevora/workspaces",
        required: "when Forge runner is enabled",
        note: "Disposable workspace root for sandbox execution."
      },
      {
        name: "FORGE_RUNNER_MAX_COMMAND_TIMEOUT_SECONDS",
        example: "180",
        required: false,
        note: "Max command timeout for sandbox verification."
      },
      {
        name: "FORGE_WRITEBACK_ALLOWED_PATH_PREFIXES",
        example: "apps/,packages/,docs/,scripts/",
        required: "when Forge runner writeback is enabled",
        note: "Comma-separated writeback path allowlist."
      },
      {
        name: "FORGE_WRITEBACK_REQUIRED_COMMANDS",
        example: "npm run typecheck,npm run build",
        required: "when Forge runner writeback is enabled",
        note: "Comma-separated commands that must pass before writeback."
      },
      {
        name: "FORGE_WRITEBACK_REQUIRED_BRANCH",
        example: "main",
        required: "recommended for production",
        note: "Restricts writeback to the approved branch."
      }
    ]
  }
];

const handoffChecklist = [
  "Production owner has approved the final target domain, API URL, and dashboard URL.",
  "All required secrets are stored in the approved secret manager or deployment platform, not in repository docs.",
  "Auth delivery is configured through webhook or SMTP and AUTH_RETURN_TEST_TOKENS=false.",
  "Redis-backed rate limiting is configured with REDIS_URL for public or multi-instance deployment.",
  "SMS, AI relay, billing, and storage providers are either fully configured or explicitly excluded from the first launch scope.",
  "Forge writeback remains disabled or has allowlisted paths, required commands, and branch restriction.",
  "Production backup owner, retention, RPO, RTO, and restore drill status are recorded.",
  "Commercial approval gates have named owners and evidence references.",
  "All verification commands that apply to the launch scope have been run and recorded.",
  "Final GO/NO-GO decision is generated before inviting real users."
];

const secretBoundary = [
  "This package contains variable names, placeholders, commands, and checklist items only.",
  "Do not paste raw production secrets, provider credentials, customer data, private key blocks, or real database connection strings into these files.",
  "Use the approved secret manager or deployment platform for final values.",
  "When sharing with a customer, send this package as instructions and collect filled values through their approved secret handoff process."
];

function parseArgs(argv = process.argv.slice(2)) {
  const options = {
    outputDir: DEFAULT_OUTPUT_DIR,
    json: false
  };

  for (const arg of argv) {
    if (arg === "--json") {
      options.json = true;
      continue;
    }

    if (arg.startsWith("--dir=")) {
      options.outputDir = arg.slice("--dir=".length);
    }
  }

  return options;
}

function assertSafeContent(path, content) {
  for (const unsafe of unsafePatterns) {
    if (unsafe.pattern.test(content)) {
      throw new Error(`Refusing to write ${path}: matched ${unsafe.label}.`);
    }
  }
}

function placeholderFor(variable) {
  if (variable.example) {
    return variable.example;
  }

  return variable.secret ? "REPLACE_WITH_SECRET_VALUE" : "REPLACE_ME";
}

function requiredLabel(value) {
  if (value === true) {
    return "required";
  }

  if (value === false || value === undefined) {
    return "optional";
  }

  return value;
}

function flattenVariables() {
  return envSections.flatMap((section) =>
    section.variables.map((variable) => ({
      ...variable,
      section: section.title,
      ownerRole: section.ownerRole
    }))
  );
}

function buildEnvExample() {
  const lines = [
    "# Basevora production environment template",
    "# Generated placeholders only. Do not commit real production secrets.",
    "# Store final values in the approved secret manager or deployment platform.",
    ""
  ];

  for (const section of envSections) {
    lines.push(`# ${section.title}`);
    lines.push(`# Owner role: ${section.ownerRole}`);
    for (const variable of section.variables) {
      lines.push(
        `# ${variable.note}`,
        `# Required: ${requiredLabel(variable.required)}`,
        `${variable.name}=${placeholderFor(variable)}`,
        ""
      );
    }
  }

  return lines.join("\n");
}

function buildChecklist() {
  const lines = [
    "# Basevora Production Environment Checklist",
    "",
    "Use this checklist before inviting real users or handing a customer deployment to operations.",
    "",
    "## Required Review",
    "",
    ...handoffChecklist.map((item) => `- [ ] ${item}`),
    "",
    "## Verification Commands",
    "",
    "| Command | Purpose |",
    "| --- | --- |",
    ...verificationCommands.map((item) => `| \`${item.command}\` | ${item.purpose} |`),
    "",
    "## Variable Groups",
    "",
    ...envSections.flatMap((section) => [
      `### ${section.title}`,
      "",
      `Owner role: ${section.ownerRole}`,
      "",
      "| Variable | Required | Secret | Notes |",
      "| --- | --- | --- | --- |",
      ...section.variables.map(
        (variable) =>
          `| \`${variable.name}\` | ${requiredLabel(variable.required)} | ${
            variable.secret ? "yes" : "no"
          } | ${variable.note} |`
      ),
      ""
    ]),
    "## Secret Boundary",
    "",
    ...secretBoundary.map((item) => `- ${item}`),
    ""
  ];

  return lines.join("\n");
}

function buildReadme(manifest) {
  return [
    "# Basevora Production Environment Handoff",
    "",
    `Generated at: ${manifest.generatedAt}`,
    "",
    "## Purpose",
    "",
    "This handoff package gives operations, customer deployment owners, and founders one non-secret place to review production environment variables, verification commands, and pre-launch responsibilities.",
    "",
    "## Files",
    "",
    "- `basevora.production.env.example` - placeholder-only production env template.",
    "- `production-env-checklist.md` - operator checklist, verification commands, and variable ownership table.",
    "- `production-env-manifest.json` - machine-readable inventory for AI staff or CI jobs.",
    "",
    "## Recommended Command Flow",
    "",
    "```bash",
    "npm run write:production-env-handoff",
    "npm run test:commercial-readiness",
    "npm run write:commercial-readiness-report",
    "npm run check:commercial-approvals",
    "npm run check:commercial-go-live",
    "npm run write:commercial-launch-package",
    "```",
    "",
    "## Secret Boundary",
    "",
    ...secretBoundary.map((item) => `- ${item}`),
    ""
  ].join("\n");
}

function buildManifest(outputDir) {
  const variables = flattenVariables();
  return {
    generatedAt: new Date().toISOString(),
    kind: "basevora-production-env-handoff",
    outputDir,
    summary: {
      sections: envSections.length,
      variables: variables.length,
      required: variables.filter((item) => item.required === true).length,
      conditional: variables.filter((item) => typeof item.required === "string").length,
      optional: variables.filter((item) => item.required === false || item.required === undefined).length,
      secretVariables: variables.filter((item) => item.secret).length,
      verificationCommands: verificationCommands.length
    },
    sections: envSections.map((section) => ({
      title: section.title,
      ownerRole: section.ownerRole,
      variables: section.variables.map((variable) => ({
        name: variable.name,
        required: requiredLabel(variable.required),
        secret: Boolean(variable.secret),
        note: variable.note
      }))
    })),
    verificationCommands,
    checklist: handoffChecklist,
    secretBoundary,
    artifacts: [
      "README.md",
      "basevora.production.env.example",
      "production-env-checklist.md",
      "production-env-manifest.json"
    ]
  };
}

async function writeText(path, content) {
  assertSafeContent(path, content);
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, content, "utf8");
}

export async function writeProductionEnvHandoff(options = {}) {
  const cwd = options.cwd ?? resolve(fileURLToPath(new URL("..", import.meta.url)));
  const outputDir = resolve(cwd, options.outputDir ?? DEFAULT_OUTPUT_DIR);
  await mkdir(outputDir, { recursive: true });

  const manifest = buildManifest(options.outputDir ?? DEFAULT_OUTPUT_DIR);
  const files = [
    {
      path: "basevora.production.env.example",
      content: buildEnvExample()
    },
    {
      path: "production-env-checklist.md",
      content: buildChecklist()
    },
    {
      path: "production-env-manifest.json",
      content: `${JSON.stringify(manifest, null, 2)}\n`
    },
    {
      path: "README.md",
      content: buildReadme(manifest)
    }
  ];

  for (const file of files) {
    await writeText(join(outputDir, file.path), file.content);
  }

  return {
    ok: true,
    result: "production-env-handoff-written",
    path: outputDir,
    files: files.length,
    summary: manifest.summary
  };
}

export async function main(argv = process.argv.slice(2)) {
  const options = parseArgs(argv);
  const result = await writeProductionEnvHandoff(options);
  if (options.json) {
    console.log(JSON.stringify(result, null, 2));
  } else {
    console.log(`Wrote Basevora production env handoff to ${result.path}`);
    console.log(`Variables: ${result.summary.variables}`);
    console.log(`Verification commands: ${result.summary.verificationCommands}`);
  }

  return result;
}

function isMainModule() {
  return process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
}

if (isMainModule()) {
  try {
    await main();
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (process.argv.includes("--json")) {
      console.log(JSON.stringify({ ok: false, result: "error", error: message }, null, 2));
    } else {
      console.error(`Production env handoff failed: ${message}`);
    }
    process.exitCode = 1;
  }
}
