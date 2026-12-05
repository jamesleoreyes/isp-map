import type { MiddlewareHandler } from "hono";

import type { AppEnv, LogEntry } from "../context.ts";

/** A caller that went before its answer was ready, as the status proxies log it. */
const CLIENT_GONE = 499;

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
    const timing = c.get("timing");
    log({
      event: "request",
      requestId,
      method: c.req.method,
      path: c.req.path,
      status: c.req.raw.signal.aborted ? CLIENT_GONE : c.res.status,
      ms: Math.round(performance.now() - started),
      outcome: c.get("outcome"),
      snapshotMs:
        timing?.snapshotMs === undefined
          ? undefined
          : Math.round(timing.snapshotMs),
      snapshotWaitMs:
        timing?.snapshotWaitMs === undefined
          ? undefined
          : Math.round(timing.snapshotWaitMs),
      snapshotFallback: timing?.fallback,
      queueMs: timing && Math.round(timing.queueMs),
      dbMs: timing && Math.round(timing.dbMs),
      buildMs: timing && Math.round(timing.buildMs),
    });
  };
