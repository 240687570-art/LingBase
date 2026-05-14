import assert from "node:assert/strict";
import test from "node:test";
import {
  buildStorageObjectKey,
  normalizeExpiresInSeconds,
  normalizeStoragePath
} from "./storage-paths.js";

test("normalizes storage paths", () => {
  assert.equal(normalizeStoragePath("/users\\u1/avatar.png"), "users/u1/avatar.png");
});

test("rejects unsafe storage paths", () => {
  assert.throws(() => normalizeStoragePath("../secret.txt"));
  assert.throws(() => normalizeStoragePath(""));
});

test("clamps signed URL expiry", () => {
  assert.equal(normalizeExpiresInSeconds(10), 60);
  assert.equal(normalizeExpiresInSeconds(9999), 3600);
  assert.equal(normalizeExpiresInSeconds(undefined), 900);
});

test("builds project-isolated object keys", () => {
  assert.equal(
    buildStorageObjectKey({
      projectId: "proj_123",
      bucketName: "avatars",
      path: "/users/u1.png"
    }),
    "projects/proj_123/buckets/avatars/users/u1.png"
  );
});

