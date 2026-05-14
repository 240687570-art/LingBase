import test from "node:test";
import assert from "node:assert/strict";
import {
  defaultAuthConfig,
  normalizeAuthConfigUpdate,
  normalizeMaxActiveSessionsPerUser,
  normalizeSessionTtlSeconds
} from "./auth-config.js";

test("normalizes auth config defaults", () => {
  assert.deepEqual(normalizeAuthConfigUpdate({}), defaultAuthConfig);
});

test("clamps auth session ttl", () => {
  assert.equal(normalizeSessionTtlSeconds(1), 300);
  assert.equal(normalizeSessionTtlSeconds(60 * 60 * 24 * 90), 60 * 60 * 24 * 30);
});

test("rejects invalid auth session ttl", () => {
  assert.throws(() => normalizeSessionTtlSeconds("3600"), /must be a number/);
});

test("clamps max active sessions per user", () => {
  assert.equal(normalizeMaxActiveSessionsPerUser(0), 1);
  assert.equal(normalizeMaxActiveSessionsPerUser(999), 20);
});

test("rejects invalid max active sessions per user", () => {
  assert.throws(() => normalizeMaxActiveSessionsPerUser("5"), /must be a number/);
});
