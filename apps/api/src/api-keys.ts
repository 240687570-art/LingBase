import { createHash, randomBytes, randomUUID } from "node:crypto";

export function createProjectApiKeySecret(): string {
  return `lb_secret_${randomUUID().replaceAll("-", "")}${randomBytes(12).toString("hex")}`;
}

export function getApiKeyPrefix(rawKey: string): string {
  return rawKey.slice(0, 20);
}

export function hashApiKey(rawKey: string, pepper: string): string {
  return createHash("sha256").update(`${rawKey}.${pepper}`).digest("hex");
}

export function createOpaqueSecret(prefix: string): string {
  return `${prefix}_${randomUUID().replaceAll("-", "")}${randomBytes(12).toString("hex")}`;
}
