// Only Cloudflare may reach the API. Its cache answers most requests and
// its rules bound the rest, so a request sent to Render directly would go
// around both.

import { createHash, timingSafeEqual } from "node:crypto";
import type { MiddlewareHandler } from "hono";
import { refusal } from "../answer.ts";
import type { AppEnv } from "../context.ts";
import { send } from "../routes/send.ts";

/** The header Cloudflare's transform rule sets on each request it passes on. */
export const ORIGIN_HEADER = "X-Origin-Auth";

// Compared as digests, so the time taken says nothing of the secret, not
// even its length.
const digest = (text: string) => createHash("sha256").update(text).digest();

/**
 * Refuses a request that doesn't carry the secret, but /healthz, which
 * Render asks itself. With no secret, as locally, every request passes.
 */
export function edgeOnly(
  secret: string | undefined,
): MiddlewareHandler<AppEnv> {
  if (!secret) return (_c, next) => next();
  const expected = digest(secret);
  return async (c, next) => {
    if (c.req.path === "/healthz") return next();
    const given = digest(c.req.header(ORIGIN_HEADER) ?? "");
    if (timingSafeEqual(given, expected)) return next();
    return send(c, refusal("forbidden"));
  };
}
