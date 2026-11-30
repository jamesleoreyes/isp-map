// The types the app, its routes, middleware and handlers share.

import type { Db } from "@isp-map/db";
import type { ByteCache } from "./lib/byte-cache.ts";
import type { VintageCache } from "./lib/vintages.ts";

/**
 * One line in the log. Ids, counts and outcomes only: never an address
 * someone searched for, or coordinates they sent.
 */
export type LogEntry = Record<string, string | number | boolean | undefined>;

/** What is running: the commit this copy was built from, where the host says. */
export type Build = { commit?: string };

export type AppOptions = {
  db: Db;
  /** What /healthz says is running. */
  build?: Build;
  /** The sites allowed to call the API from a browser. */
  webOrigins: string[];
  /** Where log lines go. Nowhere, unless given. */
  log?: (entry: LogEntry) => void;
  /** How many bytes of tiles to keep in memory. About 100 MB, unless given. */
  tileCacheBytes?: number;
};

/** What the handlers are given. */
export type Deps = {
  db: Db;
  log: (entry: LogEntry) => void;
  vintages: VintageCache;
  tiles: ByteCache;
};

export type AppEnv = {
  Variables: {
    requestId: string;
    /** What a route did with the request, for the log. */
    outcome?: string;
  };
};
