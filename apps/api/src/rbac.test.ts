import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { scopeImplies, hasScope } from "./rbac.js";

describe("RBAC scope checking", () => {
  describe("hasScope", () => {
    it("admin scope implies all other scopes", () => {
      assert.ok(hasScope(["admin"], "read"));
      assert.ok(hasScope(["admin"], "write"));
      assert.ok(hasScope(["admin"], "auth"));
      assert.ok(hasScope(["admin"], "storage"));
      assert.ok(hasScope(["admin"], "database"));
      assert.ok(hasScope(["admin"], "ai"));
      assert.ok(hasScope(["admin"], "admin"));
    });

    it("read scope only allows read", () => {
      assert.ok(hasScope(["read"], "read"));
      assert.equal(hasScope(["read"], "write"), false);
      assert.equal(hasScope(["read"], "auth"), false);
    });

    it("write scope allows read and write", () => {
      assert.ok(hasScope(["write"], "read"));
      assert.ok(hasScope(["write"], "write"));
      assert.equal(hasScope(["write"], "auth"), false);
    });

    it("specific scopes only allow their domain", () => {
      assert.ok(hasScope(["auth"], "auth"));
      assert.equal(hasScope(["auth"], "storage"), false);
      assert.ok(hasScope(["storage"], "storage"));
      assert.equal(hasScope(["storage"], "database"), false);
    });

    it("multiple scopes combine", () => {
      const scopes = ["auth", "storage"];
      assert.ok(hasScope(scopes, "auth"));
      assert.ok(hasScope(scopes, "storage"));
      assert.equal(hasScope(scopes, "database"), false);
    });
  });

  describe("scopeImplies", () => {
    it("admin implies everything", () => {
      assert.ok(scopeImplies(["admin"], "read"));
      assert.ok(scopeImplies(["admin"], "admin"));
    });

    it("write implies read", () => {
      assert.ok(scopeImplies(["write"], "read"));
      assert.ok(scopeImplies(["write"], "write"));
    });

    it("read does not imply write", () => {
      assert.equal(scopeImplies(["read"], "write"), false);
    });

    it("specific scopes imply read", () => {
      assert.ok(scopeImplies(["auth"], "read"));
      assert.ok(scopeImplies(["storage"], "read"));
    });
  });
});
