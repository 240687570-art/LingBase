import assert from "node:assert/strict";
import test from "node:test";
import { createOpaqueSecret, createProjectApiKeySecret, getApiKeyPrefix, hashApiKey } from "./api-keys.js";

test("creates project API keys with expected prefix", () => {
  const result = createProjectApiKeySecret("test_pepper");

  assert.match(result.rawKey, /^lb_secret_/);
  assert.equal(result.prefix, result.rawKey.slice(0, 20));
  assert.equal(result.prefix, getApiKeyPrefix(result.rawKey));
  assert.equal(typeof result.hash, "string");
  assert.equal(result.hash.length, 64);
});

test("hashes API keys with pepper", () => {
  const secret = "lb_secret_test";

  assert.equal(hashApiKey(secret, "pepper"), hashApiKey(secret, "pepper"));
  assert.notEqual(hashApiKey(secret, "pepper"), hashApiKey(secret, "other"));
});

test("creates opaque secrets with custom prefix", () => {
  assert.match(createOpaqueSecret("lb_refresh"), /^lb_refresh_/);
});
