// Limits on what one request may ask of the API.

import { apiError } from "@isp-map/validation";
import type { MiddlewareHandler } from "hono";
import { bodyLimit } from "hono/body-limit";
import type { AppEnv } from "../context.ts";
import { callerAddress, type Limiter } from "../lib/rate-limit.ts";

/** Refuses a caller who has sent too many requests in a short time. */
export const rateLimit =
  (limiter: Limiter): MiddlewareHandler<AppEnv> =>
  async (c, next) => {
    // Cloudflare names the caller in a header no caller can set through it.
    const allowance = limiter.take(
      callerAddress(
        c.req.header("cf-connecting-ip") ?? c.req.header("x-forwarded-for"),
      ),
    );
    if (!allowance.ok) {
      c.set("outcome", "rateLimited");
      const retryAfter = allowance.retryAfterSeconds;
      c.header("Retry-After", String(retryAfter));
      return c.json(apiError("rateLimited", { retryAfter }), 429);
    }
    await next();
  };

/** Refuses a body larger than `maxSize` bytes, which no real request is. */
export const limitBody = (maxSize: number) =>
  bodyLimit({
    maxSize,
    onError: (c) => c.json(apiError("tooLarge"), 413),
  });
