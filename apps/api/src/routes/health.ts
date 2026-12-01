import { Hono } from "hono";

import type { Build } from "../context.ts";

/**
 * Render asks this every few seconds to see whether the API is up. It says
 * which commit is answering, so a deploy knows the new API is live.
 *
 * It must never touch the database. A query that often would keep Neon awake
 * around the clock, and a sleeping database is not a reason to restart.
 */
export function healthRoutes(build?: Build) {
  return new Hono().get("/healthz", (c) => c.json({ ok: true, ...build }));
}
