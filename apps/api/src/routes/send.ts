import type { Context } from "hono";

import type { Answer } from "../answer.ts";
import type { AppEnv } from "../context.ts";

/** How long an answer may be kept. A vintage's answers never change, so they're immutable. */
export function cacheControl(maxAge: number | undefined): string {
  if (!maxAge) return "no-store";
  return maxAge >= 86_400
    ? `public, max-age=${maxAge}, immutable`
    : `public, max-age=${maxAge}`;
}

/** A handler's answer as the response, with what became of it kept for the log line. */
export function send(c: Context<AppEnv>, answer: Answer): Response {
  if (answer.outcome !== undefined) c.set("outcome", answer.outcome);
  c.header("Cache-Control", cacheControl(answer.maxAge));
  if (answer.code === 204) return c.body(null, 204);
  return c.json(answer.body, answer.code);
}
