/**
 * In-memory rate limiter using a sliding window algorithm.
 * Suitable for single-server deployments (no Redis required).
 */

interface RateLimitOptions {
  /** Time window in milliseconds */
  interval: number;
  /** Maximum number of requests allowed within the interval */
  limit: number;
}

interface RateLimitResult {
  success: boolean;
  /** Requests remaining in the current window */
  remaining: number;
  /** Unix timestamp (seconds) when the window resets */
  reset: number;
  /** The configured limit */
  limit: number;
}

interface WindowEntry {
  /** Timestamps of requests within the current window */
  timestamps: number[];
}

class RateLimiter {
  private windows: Map<string, WindowEntry> = new Map();
  private readonly interval: number;
  private readonly limit: number;
  private cleanupTimer: ReturnType<typeof setInterval>;

  constructor(options: RateLimitOptions) {
    this.interval = options.interval;
    this.limit = options.limit;

    // Clean up stale entries every 5 minutes to prevent memory leaks
    this.cleanupTimer = setInterval(() => this.cleanup(), 5 * 60 * 1000);
    // Allow the Node.js process to exit without waiting for this timer
    if (this.cleanupTimer.unref) {
      this.cleanupTimer.unref();
    }
  }

  /**
   * Check whether a request identified by `key` is within the rate limit.
   * Each call to `check` counts as a request attempt.
   */
  check(key: string): RateLimitResult {
    const now = Date.now();
    const windowStart = now - this.interval;
    const resetTime = Math.ceil((now + this.interval) / 1000);

    let entry = this.windows.get(key);

    if (!entry) {
      entry = { timestamps: [] };
      this.windows.set(key, entry);
    }

    // Remove timestamps outside the sliding window
    entry.timestamps = entry.timestamps.filter((ts) => ts > windowStart);

    if (entry.timestamps.length >= this.limit) {
      // Rate limit exceeded — do NOT add this request to the window
      const oldestInWindow = entry.timestamps[0];
      const retryReset = Math.ceil((oldestInWindow + this.interval) / 1000);

      return {
        success: false,
        remaining: 0,
        reset: retryReset,
        limit: this.limit,
      };
    }

    // Record this request
    entry.timestamps.push(now);

    return {
      success: true,
      remaining: this.limit - entry.timestamps.length,
      reset: resetTime,
      limit: this.limit,
    };
  }

  /** Remove entries whose entire window has expired */
  private cleanup(): void {
    const now = Date.now();
    const windowStart = now - this.interval;

    this.windows.forEach((entry, key) => {
      // If the most recent timestamp is older than the window, drop the entry
      if (
        entry.timestamps.length === 0 ||
        entry.timestamps[entry.timestamps.length - 1] <= windowStart
      ) {
        this.windows.delete(key);
      }
    });
  }
}

// ── Factory ──────────────────────────────────────────────────────────

export function rateLimit(options: RateLimitOptions): RateLimiter {
  return new RateLimiter(options);
}

// ── Pre-configured limiters ──────────────────────────────────────────

/** General API routes — 100 requests per 60 seconds */
export const apiLimiter = rateLimit({ interval: 60_000, limit: 100 });

/** Auth-sensitive routes (login, forgot/reset password) — 5 requests per 60 seconds */
export const authLimiter = rateLimit({ interval: 60_000, limit: 5 });

/** Export routes (CSV / Excel) — 10 requests per 60 seconds */
export const exportLimiter = rateLimit({ interval: 60_000, limit: 10 });
