import assert from "node:assert/strict";
import test from "node:test";
import { createAccessToken, verifyAccessToken } from "./tokens.js";

test("verifies access tokens", () => {
  const token = createAccessToken(
    {
      sub: "user_123",
      projectId: "proj_123",
      email: "demo@lingbase.local",
      exp: Math.floor(Date.now() / 1000) + 60
    },
    "secret"
  );

  const payload = verifyAccessToken(token, "secret");

  assert.equal(payload?.sub, "user_123");
  assert.equal(payload?.projectId, "proj_123");
});

test("rejects tokens signed with a different secret", () => {
  const token = createAccessToken(
    {
      sub: "user_123",
      projectId: "proj_123",
      email: "demo@lingbase.local",
      exp: Math.floor(Date.now() / 1000) + 60
    },
    "secret"
  );

  assert.equal(verifyAccessToken(token, "other"), undefined);
});

test("rejects expired tokens", () => {
  const token = createAccessToken(
    {
      sub: "user_123",
      projectId: "proj_123",
      email: "demo@lingbase.local",
      exp: Math.floor(Date.now() / 1000) - 1
    },
    "secret"
  );

  assert.equal(verifyAccessToken(token, "secret"), undefined);
});

