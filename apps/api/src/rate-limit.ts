import { randomUUID } from "node:crypto";
import type { RedisClientType } from "redis";

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetAt: Date;
}

export interface RateLimiter {
  readonly provider: "memory" | "redis";
  check(key: string, now?: number): Promise<RateLimitResult> | RateLimitResult;
}

export class SlidingWindowRateLimiter {
  readonly provider = "memory";
  private readonly hits = new Map<string, number[]>();

  constructor(
    private readonly maxHits: number,
    private readonly windowMs: number
  ) {}

  check(key: string, now = Date.now()): RateLimitResult {
    const windowStart = now - this.windowMs;
    const recentHits = (this.hits.get(key) ?? []).filter((hit) => hit > windowStart);
    const allowed = recentHits.length < this.maxHits;

    if (allowed) {
      recentHits.push(now);
      this.hits.set(key, recentHits);
    } else {
      this.hits.set(key, recentHits);
    }

    const oldestHit = recentHits[0] ?? now;
    return {
      allowed,
      remaining: Math.max(this.maxHits - recentHits.length, 0),
      resetAt: new Date(oldestHit + this.windowMs)
    };
  }

  clearExpired(now = Date.now()) {
    const windowStart = now - this.windowMs;

    for (const [key, hits] of this.hits.entries()) {
      const recentHits = hits.filter((hit) => hit > windowStart);
      if (recentHits.length === 0) {
        this.hits.delete(key);
      } else {
        this.hits.set(key, recentHits);
      }
    }
  }
}

const redisSlidingWindowScript = `
redis.call("ZREMRANGEBYSCORE", KEYS[1], "-inf", ARGV[2])
local count = redis.call("ZCARD", KEYS[1])
local allowed = 0
if count < tonumber(ARGV[3]) then
  redis.call("ZADD", KEYS[1], ARGV[1], ARGV[5])
  count = count + 1
  allowed = 1
end
redis.call("PEXPIRE", KEYS[1], ARGV[4])
local oldest = redis.call("ZRANGE", KEYS[1], 0, 0, "WITHSCORES")
local reset_at = tonumber(ARGV[1]) + tonumber(ARGV[4])
if oldest[2] then
  reset_at = tonumber(oldest[2]) + tonumber(ARGV[4])
end
local remaining = tonumber(ARGV[3]) - count
if remaining < 0 then
  remaining = 0
end
return { allowed, remaining, reset_at }
`;

export class RedisSlidingWindowRateLimiter implements RateLimiter {
  readonly provider = "redis";

  constructor(
    private readonly client: Pick<RedisClientType, "sendCommand">,
    private readonly prefix: string,
    private readonly maxHits: number,
    private readonly windowMs: number
  ) {}

  async check(key: string, now = Date.now()): Promise<RateLimitResult> {
    const storageKey = `${this.prefix}:${key}`;
    const result = (await this.client.sendCommand([
      "EVAL",
      redisSlidingWindowScript,
      "1",
      storageKey,
      String(now),
      String(now - this.windowMs),
      String(this.maxHits),
      String(this.windowMs),
      `${now}:${randomUUID()}`
    ])) as [number, number, number];

    return {
      allowed: result[0] === 1,
      remaining: Number(result[1]),
      resetAt: new Date(Number(result[2]))
    };
  }
}
