import test from "node:test";
import assert from "node:assert/strict";
import { SlidingWindowRateLimiter } from "./rate-limit.js";

test("allows requests within the sliding window limit", () => {
  const limiter = new SlidingWindowRateLimiter(2, 1000);

  assert.equal(limiter.check("project:user", 1000).allowed, true);
  assert.equal(limiter.check("project:user", 1100).allowed, true);
});

test("blocks requests after the sliding window limit", () => {
  const limiter = new SlidingWindowRateLimiter(2, 1000);

  limiter.check("project:user", 1000);
  limiter.check("project:user", 1100);
  const blocked = limiter.check("project:user", 1200);

  assert.equal(blocked.allowed, false);
  assert.equal(blocked.remaining, 0);
});

test("allows requests after the window resets", () => {
  const limiter = new SlidingWindowRateLimiter(2, 1000);

  limiter.check("project:user", 1000);
  limiter.check("project:user", 1100);

  assert.equal(limiter.check("project:user", 2101).allowed, true);
});
