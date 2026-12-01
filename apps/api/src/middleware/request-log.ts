import type { MiddlewareHandler } from "hono";

import type { AppEnv, LogEntry } from "../context.ts";

/**
 * One log line per request, written once the answer is known, with an id
 * the answer carries too. The path only, never the query or the body. A
 * healthy answer to the host's health check is left out: it comes every few
 * seconds and would bury everything else.
 */
export const requestLog =
  (log: (entry: LogEntry) => void): MiddlewareHandler<AppEnv> =>
  async (c, next) => {
    const started = performance.now();
    const requestId = crypto.randomUUID();
    c.set("requestId", requestId);
    c.header("X-Request-Id", requestId);
    await next();
    if (c.req.path === "/healthz" && c.res.status === 200) return;
    log({
      event: "request",
      requestId,
      method: c.req.method,
      path: c.req.path,
      status: c.res.status,
      ms: Math.round(performance.now() - started),
      outcome: c.get("outcome"),
    });
  };
