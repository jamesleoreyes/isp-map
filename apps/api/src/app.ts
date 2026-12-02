// The API: one log line per request, safe answers to errors, and the routes.

import { apiError } from "@isp-map/validation";
import { Hono, type MiddlewareHandler } from "hono";
import { cors } from "hono/cors";
import { HTTPException } from "hono/http-exception";
import { secureHeaders } from "hono/secure-headers";

import type { AppEnv, AppOptions, Deps } from "./context.ts";
import { createByteCache } from "./lib/byte-cache.ts";
import { censusBlockFinder } from "./lib/census.ts";
import { createGate, type GateLimits } from "./lib/gate.ts";
import { createLru } from "./lib/lru.ts";
import { originMatcher } from "./lib/origins.ts";
import { createLimiter } from "./lib/rate-limit.ts";
import { createSingleFlight } from "./lib/single-flight.ts";
import { createVintageCache } from "./lib/vintages.ts";
import { requestLog } from "./middleware/request-log.ts";
import { healthRoutes } from "./routes/health.ts";
import { mapRoutes } from "./routes/map.ts";
import { placeRoutes } from "./routes/places.ts";

export type { AppOptions, Build, LogEntry } from "./context.ts";

const TILE_CACHE_BYTES = 100 * 2 ** 20;
const AREA_CACHE_ENTRIES = 5000;
const LOOKUP_LIMIT = { limit: 20, windowMs: 60_000 };

// Six of the pool's ten connections build at once, leaving four for the
// quick queries. One visitor's first view asks for thirty tiles or more, so
// the queue is long; a wait it can't finish in 15 seconds is refused,
// well before Cloudflare would give up on the origin.
const BUILD_LIMITS: GateLimits = { open: 6, queue: 300, waitMs: 15_000 };

/**
 * Who may read the API from a browser. Its GET answers are public, and
 * Cloudflare keeps them by their address alone, whoever asked first, so
 * any site may read them. A lookup, the one POST, comes only from the
 * sites in WEB_ORIGINS. A preflight is answered for the method it asks
 * about, so another site's GET that has to ask first is let through too.
 */
function corsFor(webOrigins: readonly string[]): MiddlewareHandler {
  const anySite = cors({ origin: "*", allowMethods: ["GET"], maxAge: 86_400 });
  const ourSites = cors({
    origin: originMatcher(webOrigins),
    allowMethods: ["GET", "POST"],
    allowHeaders: ["Content-Type"],
    maxAge: 86_400,
  });
  return (c, next) => {
    const method =
      c.req.method === "OPTIONS"
        ? c.req.header("Access-Control-Request-Method")
        : c.req.method;
    return method === "GET" || method === "HEAD"
      ? anySite(c, next)
      : ourSites(c, next);
  };
}

export function createApp(options: AppOptions) {
  const deps: Deps = {
    db: options.db,
    log: options.log ?? (() => {}),
    vintages: createVintageCache(options.db),
    tiles: createByteCache(options.tileCacheBytes ?? TILE_CACHE_BYTES),
    areas: createLru(AREA_CACHE_ENTRIES),
    builds: {
      gate: createGate(options.buildLimits ?? BUILD_LIMITS),
      flights: createSingleFlight(),
    },
    findBlock: options.findBlock ?? censusBlockFinder(),
  };
  const app = new Hono<AppEnv>();

  app.use(requestLog(deps.log));
  // The site is on another origin and draws the tiles from here.
  app.use(secureHeaders({ crossOriginResourcePolicy: "cross-origin" }));
  app.use("/v1/*", corsFor(options.webOrigins));
  app.onError((error, c) => {
    // Hono throws this for a JSON body that won't parse.
    if (error instanceof HTTPException && error.status === 400) {
      c.set("outcome", "unreadable");
      return c.json(apiError("unreadable"), 400);
    }
    deps.log({
      event: "error",
      requestId: c.get("requestId"),
      name: error.name,
    });
    return c.json(apiError("internal"), 500);
  });
  app.notFound((c) => c.json(apiError("notFound"), 404));

  return app
    .route("/", healthRoutes(options.build))
    .route("/", mapRoutes(deps))
    .route(
      "/",
      placeRoutes(deps, createLimiter(options.lookupLimit ?? LOOKUP_LIMIT)),
    );
}

export type AppType = ReturnType<typeof createApp>;
