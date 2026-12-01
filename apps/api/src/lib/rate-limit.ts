export type RateLimit = {
  /** Requests allowed per window, for one caller. */
  limit: number;
  windowMs: number;
};

export type Limiter = {
  /**
   * Counts one request from `key`. Once the caller has used its allowance,
   * `ok` is false and `retryAfterSeconds` says when the window ends.
   */
  take(key: string): { ok: boolean; retryAfterSeconds: number };
};

/**
 * A count per caller, kept in memory. That is enough while the API is one
 * instance; with more than one, each would keep its own count.
 */
export function createLimiter(
  { limit, windowMs }: RateLimit,
  now: () => number = Date.now,
): Limiter {
  const windows = new Map<string, { count: number; endsAt: number }>();

  return {
    take(key) {
      const time = now();

      // Forget finished windows before the map can grow without limit.
      if (windows.size > 5_000) {
        for (const [caller, window] of windows) {
          if (window.endsAt <= time) windows.delete(caller);
        }
      }

      const current = windows.get(key);
      if (!current || current.endsAt <= time) {
        windows.set(key, { count: 1, endsAt: time + windowMs });
        return { ok: true, retryAfterSeconds: 0 };
      }

      current.count += 1;
      return {
        ok: current.count <= limit,
        retryAfterSeconds: Math.ceil((current.endsAt - time) / 1000),
      };
    },
  };
}

/**
 * Who is calling, for the rate limit. Render puts the caller's address first
 * in X-Forwarded-For. A caller can send that header too, so this slows down
 * careless repeats; it is not a wall.
 */
export function callerAddress(forwardedFor: string | undefined): string {
  return forwardedFor?.split(",")[0]?.trim() || "unknown";
}
