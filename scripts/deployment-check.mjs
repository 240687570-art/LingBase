const env = process.env;

const required = [
  {
    name: "DATABASE_URL",
    detail: "Postgres connection string for LingBase control-plane data."
  },
  {
    name: "API_KEY_PEPPER",
    detail: "Pepper used when hashing project API keys."
  },
  {
    name: "JWT_SECRET",
    detail: "Secret used for Auth access token signing."
  },
  {
    name: "AUTH_RETURN_TEST_TOKENS",
    expected: "false",
    detail: "Must be false outside local development."
  },
  {
    name: "AUTH_DELIVERY_PROVIDER",
    expected: "webhook",
    detail: "Private deployments should deliver Auth tokens through a customer-controlled gateway."
  },
  {
    name: "AUTH_DELIVERY_WEBHOOK_URL",
    detail: "Customer notification gateway endpoint for password reset and email verification."
  },
  {
    name: "AUTH_DELIVERY_WEBHOOK_SECRET",
    detail: "Shared secret for signing Auth delivery webhook events."
  },
  {
    name: "S3_ENDPOINT",
    aliases: ["MINIO_ENDPOINT"],
    detail: "S3-compatible object storage endpoint."
  },
  {
    name: "S3_ACCESS_KEY",
    aliases: ["MINIO_ACCESS_KEY"],
    detail: "Object storage access key."
  },
  {
    name: "S3_SECRET_KEY",
    aliases: ["MINIO_SECRET_KEY"],
    detail: "Object storage secret key."
  },
  {
    name: "S3_BUCKET",
    aliases: ["MINIO_BUCKET"],
    detail: "Object storage bucket for LingBase files."
  }
];

const recommended = [
  {
    name: "LINGBASE_PUBLIC_API_URL",
    detail: "Smoke test target API URL."
  },
  {
    name: "S3_REGION",
    detail: "Object storage region; use local only for development."
  },
  {
    name: "SESSION_TTL_SECONDS",
    detail: "Auth session TTL matched to customer policy."
  }
];

const approvals = [
  "Docker-capable host or verified runtime environment",
  "Backup location, retention policy, and restore owner",
  "Notification provider ownership and SMS/email sender approval",
  "Production secrets storage location",
  "Pilot pricing, SLA, and support commitments"
];

function readVar(item) {
  const keys = [item.name, ...(item.aliases ?? [])];
  const found = keys.find((key) => env[key] && env[key]?.trim() !== "");
  return found
    ? { ok: true, key: found, value: env[found] }
    : { ok: false, key: item.name, value: undefined };
}

function statusLine(status, name, detail) {
  return `${status} ${name} - ${detail}`;
}

function main() {
  const errors = [];
  const warnings = [];
  const lines = ["LingBase private deployment check", ""];

  lines.push("Required environment:");
  for (const item of required) {
    const result = readVar(item);
    if (!result.ok) {
      errors.push(item.name);
      lines.push(statusLine("MISSING", item.name, item.detail));
      continue;
    }

    if (item.expected && result.value !== item.expected) {
      errors.push(item.name);
      lines.push(statusLine("INVALID", item.name, `expected ${item.expected}; ${item.detail}`));
      continue;
    }

    lines.push(statusLine("OK", result.key, item.detail));
  }

  lines.push("", "Recommended environment:");
  for (const item of recommended) {
    const result = readVar(item);
    if (!result.ok) {
      warnings.push(item.name);
      lines.push(statusLine("WARN", item.name, item.detail));
      continue;
    }

    lines.push(statusLine("OK", result.key, item.detail));
  }

  lines.push("", "Approval-gated items:");
  for (const item of approvals) {
    lines.push(`APPROVAL ${item}`);
  }

  lines.push("");
  if (errors.length > 0) {
    lines.push(`Result: blocked (${errors.length} required item(s) missing or invalid).`);
    console.log(lines.join("\n"));
    process.exitCode = 1;
    return;
  }

  if (warnings.length > 0) {
    lines.push(`Result: pass with warnings (${warnings.length} recommended item(s) missing).`);
    console.log(lines.join("\n"));
    return;
  }

  lines.push("Result: pass.");
  console.log(lines.join("\n"));
}

main();
