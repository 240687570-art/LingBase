import test from "node:test";
import assert from "node:assert/strict";
import { requireControlPlaneToken } from "./authz.js";

function makeReply() {
  return {
    statusCode: 200,
    payload: undefined as unknown,
    code(value: number) {
      this.statusCode = value;
      return this;
    },
    send(value: unknown) {
      this.payload = value;
      return this;
    }
  };
}

test("control plane token guard stays open when no token is configured", () => {
  const reply = makeReply();

  assert.equal(
    requireControlPlaneToken({ headers: {} } as never, reply as never, undefined),
    true
  );
  assert.equal(reply.statusCode, 200);
});

test("control plane token guard rejects missing or invalid tokens", () => {
  const missingReply = makeReply();
  const invalidReply = makeReply();

  assert.equal(
    requireControlPlaneToken({ headers: {} } as never, missingReply as never, "expected"),
    false
  );
  assert.equal(missingReply.statusCode, 401);
  assert.deepEqual(missingReply.payload, { error: "Control plane token is required." });

  assert.equal(
    requireControlPlaneToken(
      { headers: { "x-lingbase-control-plane-token": "wrong" } } as never,
      invalidReply as never,
      "expected"
    ),
    false
  );
  assert.equal(invalidReply.statusCode, 401);
});

test("control plane token guard accepts the configured token", () => {
  const reply = makeReply();

  assert.equal(
    requireControlPlaneToken(
      { headers: { "x-lingbase-control-plane-token": "expected" } } as never,
      reply as never,
      "expected"
    ),
    true
  );
  assert.equal(reply.statusCode, 200);
});
