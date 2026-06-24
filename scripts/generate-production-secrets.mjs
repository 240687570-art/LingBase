#!/usr/bin/env node
/**
 * LingBase Production Secrets Generator
 * Usage: node scripts/generate-production-secrets.mjs [--output .env.production]
 */
import { randomBytes } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

function generateSecret(length) {
  return randomBytes(length || 48).toString("base64url");
}

function generatePassword(length) {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%^&*";
  const len = length || 32;
  let password = "";
  const bytes = randomBytes(len);
  for (let i = 0; i < len; i++) { password += chars[bytes[i] % chars.length]; }
  return password;
}

const secrets = {
  JWT_SECRET: generateSecret(48),
  API_KEY_PEPPER: generateSecret(48),
  POSTGRES_PASSWORD: generatePassword(32),
  S3_SECRET_KEY: generateSecret(48),
  MINIO_ROOT_PASSWORD: generatePassword(32),
  LINGBASE_CONTROL_PLANE_TOKEN: generateSecret(48),
  AUTH_DELIVERY_WEBHOOK_SECRET: generateSecret(32),
};

console.log("\n=== LingBase Production Secrets ===\n");
console.log("Generated at:", new Date().toISOString());
console.log("\nAdd these to your .env.production:\n");

for (const [key, value] of Object.entries(secrets)) {
  console.log(key + "=" + value);
}

console.log("\n--- Security Notes ---");
console.log("- All secrets are >= 32 characters");
console.log("- Store securely (not in code repository)");
console.log("- Rotate every 90-180 days");

const args = process.argv.slice(2);
const outputIdx = args.indexOf("--output");
if (outputIdx >= 0 && args[outputIdx + 1]) {
  const outputPath = resolve(args[outputIdx + 1]);
  let content = "\n# Auto-generated secrets (" + new Date().toISOString() + ")\n";
  for (const [key, value] of Object.entries(secrets)) {
    content += key + "=" + value + "\n";
  }
  writeFileSync(outputPath, content, { flag: "a" });
  console.log("\nAppended to:", outputPath);
}
