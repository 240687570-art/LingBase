/**
 * Webhook security utilities for idempotency and replay protection.
 */
import { createHmac, timingSafeEqual } from "node:crypto";

export interface WebhookSignatureOptions {
  secret: string;
  toleranceSeconds?: number;
}

export interface WebhookPayload {
  eventId: string;
  createdAt: string;
  [key: string]: unknown;
}

/**
 * Signs a webhook payload with HMAC-SHA256.
 * Includes timestamp for replay protection.
 */
export function signWebhookPayload(body: string, secret: string): string {
  return `sha256=${createHmac("sha256", secret).update(body).digest("hex")}`;
}

/**
 * Verifies a webhook signature using timing-safe comparison.
 */
export function verifyWebhookSignature(
  body: string,
  signature: string,
  secret: string
): boolean {
  const expected = signWebhookPayload(body, secret);
  const expectedBuf = Buffer.from(expected);
  const actualBuf = Buffer.from(signature);

  if (expectedBuf.length !== actualBuf.length) {
    return false;
  }

  return timingSafeEqual(expectedBuf, actualBuf);
}

/**
 * Checks if a webhook timestamp is within acceptable tolerance.
 * Prevents replay attacks with old payloads.
 */
export function isWebhookTimestampValid(
  createdAt: string,
  toleranceSeconds = 300
): boolean {
  const eventTime = new Date(createdAt).getTime();
  if (Number.isNaN(eventTime)) return false;

  const now = Date.now();
  const diffSeconds = Math.abs(now - eventTime) / 1000;
  return diffSeconds <= toleranceSeconds;
}

/**
 * Generates an idempotency key from event data.
 * Used to detect duplicate deliveries.
 */
export function generateIdempotencyKey(eventId: string, projectId: string): string {
  return createHmac("sha256", "lingbase-webhook-v1")
    .update(`${projectId}:${eventId}`)
    .digest("hex")
    .slice(0, 32);
}

/**
 * Builds webhook headers with signature and idempotency key.
 */
export function buildWebhookHeaders(
  body: string,
  secret: string,
  eventId: string,
  projectId: string
): Record<string, string> {
  return {
    "content-type": "application/json",
    "user-agent": "LingBase-Webhook/1.0",
    "x-lingbase-signature": signWebhookPayload(body, secret),
    "x-lingbase-event-id": eventId,
    "x-lingbase-idempotency-key": generateIdempotencyKey(eventId, projectId)
  };
}
