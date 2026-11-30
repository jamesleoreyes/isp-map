// The API: one log line per request, safe answers to errors, and the routes.

import { apiError } from "@isp-map/validation";
import { Hono } from "hono";
import { cors } from "hono/cors";
import { secureHeaders } from "hono/secure-headers";

import type { AppEnv, AppOptions, Deps } from "./context.ts";
import { createByteCache } from "./lib/byte-cache.ts";
import { createVintageCache } from "./lib/vintages.ts";
import { requestLog } from "./middleware/request-log.ts";
import { healthRoutes } from "./routes/health.ts";
import { mapRoutes } from "./routes/map.ts";

export type { AppOptions, Build, LogEntry } from "./context.ts";

const TILE_CACHE_BYTES = 100 * 2 ** 20;

export function createApp(options: AppOptions) {
  const deps: Deps = {
    db: options.db,
    log: options.log ?? (() => {}),
    vintages: createVintageCache(options.db),
    tiles: createByteCache(options.tileCacheBytes ?? TILE_CACHE_BYTES),
  };
  const app = new Hono<AppEnv>();

  app.use(requestLog(deps.log));
  // The site is on another origin and draws the tiles from here.
  app.use(secureHeaders({ crossOriginResourcePolicy: "cross-origin" }));
  app.use(
    "/v1/*",
    cors({
      origin: options.webOrigins,
      allowMethods: ["GET", "POST"],
      allowHeaders: ["Content-Type"],
      maxAge: 86_400,
    }),
  );
  app.onError((error, c) => {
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
    .route("/", mapRoutes(deps));
}

export type AppType = ReturnType<typeof createApp>;
