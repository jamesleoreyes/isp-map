import type { Context } from "hono";

import type { Answer } from "../answer.ts";
import type { AppEnv } from "../context.ts";
import { serverTiming, type Timing } from "../lib/builds.ts";

/** How long an answer may be kept. A vintage's answers never change, so they're immutable. */
export function cacheControl(maxAge: number | undefined): string {
  if (!maxAge) return "no-store";
  return maxAge >= 86_400
    ? `public, max-age=${maxAge}, immutable`
    : `public, max-age=${maxAge}`;
}

/** What became of a request, and how long its build took, kept for the log line. */
export function note(
  c: Context<AppEnv>,
  outcome: string | undefined,
  timing: Timing | undefined,
): void {
  if (outcome !== undefined) c.set("outcome", outcome);
  if (timing === undefined) return;
  c.set("timing", timing);
  c.header("Server-Timing", serverTiming(timing));
}

/** A handler's answer as the response. */
export function send(c: Context<AppEnv>, answer: Answer): Response {
  note(c, answer.outcome, answer.timing);
  c.header("Cache-Control", cacheControl(answer.maxAge));
  if (answer.retryAfter !== undefined) {
    c.header("Retry-After", String(answer.retryAfter));
  }
  if (answer.code === 204) return c.body(null, 204);
  return c.json(answer.body, answer.code);
}
