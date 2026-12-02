// Limits on what one request, and one caller, may ask of the API.

import type { Context, MiddlewareHandler } from "hono";
import { bodyLimit } from "hono/body-limit";
import { refusal } from "../answer.ts";
import type { AppEnv } from "../context.ts";
import {
  callerAddress,
  createLimiter,
  type Limiter,
  type RateLimit,
} from "../lib/rate-limit.ts";
import { send } from "../routes/send.ts";

/**
 * The kinds of request that each have an allowance: tiles, which the map
 * asks for by the dozen; lookups, which each ask the Census Bureau; and
 * every other read.
 */
export type RequestKind = "tiles" | "lookups" | "reads";

export type Allowances = Record<RequestKind, RateLimit>;

/** What kind of request this is, by its method and path. */
export function kindOf(method: string, path: string): RequestKind {
  if (method === "POST") return "lookups";
  // /v1/:vintage/tiles/:z/:x/:y
  return path.split("/")[3] === "tiles" ? "tiles" : "reads";
}

/** Who is calling. Cloudflare names the caller in a header no caller can set through it. */
function callerOf(c: Context<AppEnv>): string {
  return callerAddress(
    c.req.header("cf-connecting-ip") ?? c.req.header("x-forwarded-for"),
  );
}

/** Refuses a caller who has asked for too much of one kind in a short time. */
export function rateLimits(allowances: Allowances): MiddlewareHandler<AppEnv> {
  const limiters: Record<RequestKind, Limiter> = {
    tiles: createLimiter(allowances.tiles),
    lookups: createLimiter(allowances.lookups),
    reads: createLimiter(allowances.reads),
  };
  return async (c, next) => {
    const limiter = limiters[kindOf(c.req.method, c.req.path)];
    const allowance = limiter.take(callerOf(c));
    if (allowance.ok) return next();
    const retryAfter = allowance.retryAfterSeconds;
    return send(c, { ...refusal("rateLimited", { retryAfter }), retryAfter });
  };
}

/** Refuses a body larger than `maxSize` bytes, which no real request is. */
export const limitBody = (maxSize: number) =>
  bodyLimit({
    maxSize,
    onError: (c) => send(c, refusal("tooLarge")),
  });
