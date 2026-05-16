import test from "node:test";
import assert from "node:assert/strict";
import { RedisSlidingWindowRateLimiter, SlidingWindowRateLimiter } from "./rate-limit.js";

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

test("redis limiter delegates atomic sliding-window check", async () => {
  const commands: string[][] = [];
  const limiter = new RedisSlidingWindowRateLimiter(
    {
      sendCommand: async (command: string[]) => {
        commands.push(command);
        return [1, 4, 2000];
      }
    },
    "lingbase:test",
    5,
    1000
  );

  const result = await limiter.check("project:user", 1000);

  assert.equal(result.allowed, true);
  assert.equal(result.remaining, 4);
  assert.equal(result.resetAt.toISOString(), new Date(2000).toISOString());
  assert.equal(commands[0]?.[0], "EVAL");
  assert.equal(commands[0]?.[2], "1");
  assert.equal(commands[0]?.[3], "lingbase:test:project:user");
});
