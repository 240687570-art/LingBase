import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  signWebhookPayload,
  verifyWebhookSignature,
  isWebhookTimestampValid,
  generateIdempotencyKey,
  buildWebhookHeaders
} from "./webhook-security.js";

describe("Webhook security", () => {
  describe("signWebhookPayload", () => {
    it("produces sha256 HMAC signature", () => {
      const sig = signWebhookPayload('{"test":true}', "secret");
      assert.ok(sig.startsWith("sha256="));
      assert.equal(sig.length, 7 + 64); // "sha256=" + 64 hex chars
    });

    it("produces consistent signatures", () => {
      const sig1 = signWebhookPayload('{"test":true}', "secret");
      const sig2 = signWebhookPayload('{"test":true}', "secret");
      assert.equal(sig1, sig2);
    });

    it("produces different signatures for different payloads", () => {
      const sig1 = signWebhookPayload('{"test":true}', "secret");
      const sig2 = signWebhookPayload('{"test":false}', "secret");
      assert.notEqual(sig1, sig2);
    });

    it("produces different signatures for different secrets", () => {
      const sig1 = signWebhookPayload('{"test":true}', "secret1");
      const sig2 = signWebhookPayload('{"test":true}', "secret2");
      assert.notEqual(sig1, sig2);
    });
  });

  describe("verifyWebhookSignature", () => {
    it("verifies valid signature", () => {
      const body = '{"eventId":"123","createdAt":"2026-01-01T00:00:00Z"}';
      const sig = signWebhookPayload(body, "secret");
      assert.ok(verifyWebhookSignature(body, sig, "secret"));
    });

    it("rejects invalid signature", () => {
      const body = '{"eventId":"123"}';
      assert.equal(verifyWebhookSignature(body, "sha256=invalid", "secret"), false);
    });

    it("rejects tampered body", () => {
      const body = '{"eventId":"123"}';
      const sig = signWebhookPayload(body, "secret");
      assert.equal(verifyWebhookSignature('{"eventId":"456"}', sig, "secret"), false);
    });

    it("rejects wrong secret", () => {
      const body = '{"eventId":"123"}';
      const sig = signWebhookPayload(body, "secret1");
      assert.equal(verifyWebhookSignature(body, sig, "secret2"), false);
    });
  });

  describe("isWebhookTimestampValid", () => {
    it("accepts recent timestamps", () => {
      const recent = new Date(Date.now() - 60000).toISOString(); // 1 minute ago
      assert.ok(isWebhookTimestampValid(recent));
    });

    it("rejects old timestamps", () => {
      const old = new Date(Date.now() - 600000).toISOString(); // 10 minutes ago
      assert.equal(isWebhookTimestampValid(old, 300), false);
    });

    it("accepts future timestamps within tolerance", () => {
      const future = new Date(Date.now() + 60000).toISOString(); // 1 minute in future
      assert.ok(isWebhookTimestampValid(future));
    });

    it("rejects invalid date strings", () => {
      assert.equal(isWebhookTimestampValid("not-a-date"), false);
    });
  });

  describe("generateIdempotencyKey", () => {
    it("produces consistent keys for same event", () => {
      const key1 = generateIdempotencyKey("event-123", "proj-abc");
      const key2 = generateIdempotencyKey("event-123", "proj-abc");
      assert.equal(key1, key2);
    });

    it("produces different keys for different events", () => {
      const key1 = generateIdempotencyKey("event-123", "proj-abc");
      const key2 = generateIdempotencyKey("event-456", "proj-abc");
      assert.notEqual(key1, key2);
    });

    it("produces different keys for different projects", () => {
      const key1 = generateIdempotencyKey("event-123", "proj-abc");
      const key2 = generateIdempotencyKey("event-123", "proj-xyz");
      assert.notEqual(key1, key2);
    });

    it("returns 32-char hex string", () => {
      const key = generateIdempotencyKey("event-123", "proj-abc");
      assert.equal(key.length, 32);
      assert.match(key, /^[0-9a-f]+$/);
    });
  });

  describe("buildWebhookHeaders", () => {
    it("includes all required headers", () => {
      const headers = buildWebhookHeaders('{"test":true}', "secret", "event-123", "proj-abc");
      assert.ok(headers["content-type"]);
      assert.ok(headers["user-agent"]);
      assert.ok(headers["x-lingbase-signature"]);
      assert.ok(headers["x-lingbase-event-id"]);
      assert.ok(headers["x-lingbase-idempotency-key"]);
    });

    it("includes correct event ID", () => {
      const headers = buildWebhookHeaders('{"test":true}', "secret", "event-123", "proj-abc");
      assert.equal(headers["x-lingbase-event-id"], "event-123");
    });

    it("includes valid signature", () => {
      const body = '{"test":true}';
      const headers = buildWebhookHeaders(body, "secret", "event-123", "proj-abc");
      assert.ok(verifyWebhookSignature(body, headers["x-lingbase-signature"], "secret"));
    });
  });
});
