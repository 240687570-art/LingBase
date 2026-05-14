export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetAt: Date;
}

export class SlidingWindowRateLimiter {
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
