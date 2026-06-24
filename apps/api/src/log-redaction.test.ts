import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { redactLogObject, redactUrl, maskToken, createRedactingLogger } from "./log-redaction.js";

describe("Log redaction", () => {
  describe("redactLogObject", () => {
    it("redacts password fields", () => {
      const result = redactLogObject({ email: "test@example.com", password: "secret123" });
      assert.equal(result.email, "test@example.com");
      assert.equal(result.password, "[REDACTED]");
    });

    it("redacts token fields", () => {
      const result = redactLogObject({ accessToken: "eyJhbGc...", refreshToken: "lb_refresh_xxx" });
      assert.equal(result.accessToken, "[REDACTED]");
      assert.equal(result.refreshToken, "[REDACTED]");
    });

    it("redacts API key fields", () => {
      const result = redactLogObject({ apiKey: "sk-xxx", key_hash: "abc123" });
      assert.equal(result.apiKey, "[REDACTED]");
      assert.equal(result.key_hash, "[REDACTED]");
    });

    it("redacts database URLs", () => {
      const result = redactLogObject({ databaseUrl: "postgres://user:pass@host/db" });
      assert.equal(result.databaseUrl, "[REDACTED]");
    });

    it("redacts nested objects", () => {
      const result = redactLogObject({
        user: { email: "test@example.com" },
        auth: { password: "secret", token: "xxx" }
      });
      assert.equal((result.user as any).email, "test@example.com");
      assert.equal((result.auth as any).password, "[REDACTED]");
      assert.equal((result.auth as any).token, "[REDACTED]");
    });

    it("redacts string values that look like secrets", () => {
      const result = redactLogObject({ someField: "lb_secret_abc123def456" });
      assert.equal(result.someField, "[REDACTED]");
    });

    it("preserves non-sensitive values", () => {
      const result = redactLogObject({
        projectId: "proj_123",
        count: 42,
        active: true,
        tags: ["a", "b"]
      });
      assert.equal(result.projectId, "proj_123");
      assert.equal(result.count, 42);
      assert.equal(result.active, true);
      assert.deepEqual(result.tags, ["a", "b"]);
    });
  });

  describe("redactUrl", () => {
    it("redacts credentials from URL", () => {
      const result = redactUrl("postgres://user:password@localhost:5432/db");
      assert.ok(!result.includes("password"));
      assert.ok(result.includes("REDACTED") || result.includes("%5BREDACTED%5D"));
    });

    it("handles URLs without credentials", () => {
      const result = redactUrl("https://api.example.com/v1");
      assert.equal(result, "https://api.example.com/v1");
    });

    it("handles invalid URLs", () => {
      const result = redactUrl("not-a-url");
      assert.equal(result, "[INVALID URL]");
    });
  });

  describe("maskToken", () => {
    it("masks long tokens", () => {
      const result = maskToken("lb_secret_abcdef1234567890abcdef");
      assert.ok(result.startsWith("lb_s"));
      assert.ok(result.endsWith("cdef"));
      assert.ok(result.includes("***"));
    });

    it("fully redacts short tokens", () => {
      const result = maskToken("short");
      assert.equal(result, "[REDACTED]");
    });

    it("respects visible chars parameter", () => {
      const result = maskToken("lb_secret_abcdef1234567890", 6);
      assert.ok(result.startsWith("lb_sec"));
      assert.ok(result.endsWith("7890"));
    });
  });

  describe("createRedactingLogger", () => {
    it("redacts sensitive data in log calls", () => {
      const logs: Array<{ bindings: Record<string, unknown>; message: string }> = [];
      const mockLogger = {
        info: (bindings: Record<string, unknown>, message: string) => {
          logs.push({ bindings, message });
        }
      };

      const redactingLogger = createRedactingLogger(mockLogger);
      redactingLogger.info({ password: "secret", email: "test@example.com" }, "test message");

      assert.equal(logs.length, 1);
      assert.equal(logs[0].bindings.password, "[REDACTED]");
      assert.equal(logs[0].bindings.email, "test@example.com");
    });
  });
});
