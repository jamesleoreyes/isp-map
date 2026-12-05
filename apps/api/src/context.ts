// The types the app, its routes, middleware and handlers share.

import type { Db } from "@isp-map/db";
import type { AreaIspsAnswer } from "@isp-map/validation";
import type { Builds, Timing } from "./lib/builds.ts";
import type { ByteCache } from "./lib/byte-cache.ts";
import type { BlockFinder } from "./lib/census.ts";
import type { GateLimits } from "./lib/gate.ts";
import type { Lru } from "./lib/lru.ts";
import type { ProviderSnapshots } from "./lib/provider-snapshot/service.ts";
import type { Report } from "./lib/reporter.ts";
import type { VintageCache } from "./lib/vintages.ts";
import type { Allowances } from "./middleware/limits.ts";

/**
 * One line in the log. Ids, counts and outcomes only: never an address
 * someone searched for, or coordinates they sent.
 */
export type LogEntry = Record<string, string | number | boolean | undefined>;

/** What is running: the commit this copy was built from, where the host says. */
export type Build = { commit?: string };

export type AppOptions = {
  snapshots?: ProviderSnapshots;
  vintages?: VintageCache;
  db: Db;
  /** What /healthz says is running. */
  build?: Build;
  /** The sites allowed to make lookups from a browser; a * stands for a family of them. */
  webOrigins: string[];
  /** Where log lines go. Nowhere, unless given. */
  log?: (entry: LogEntry) => void;
  /** Where an unexpected error is reported, with where it happened. Nowhere, unless given. */
  report?: Report;
  /** How many bytes of tiles to keep in memory. About 100 MB, unless given. */
  tileCacheBytes?: number;
  /** Where lookups find a point's census block. The Census Bureau's geocoder, unless given. */
  findBlock?: BlockFinder;
  /** How much one caller may ask for, of each kind of request. As app.ts says, unless given. */
  limits?: Partial<Allowances>;
  /**
   * The secret Cloudflare adds to each request it passes on. Given, every
   * request but /healthz must carry it. Not given, as locally, none need to.
   */
  originSecret?: string;
  /** How many tiles and views may be built at once, and how long the rest may wait. */
  buildLimits?: GateLimits;
};

/** What the handlers are given. */
export type Deps = {
  snapshots?: ProviderSnapshots;
  db: Db;
  log: (entry: LogEntry) => void;
  vintages: VintageCache;
  tiles: ByteCache;
  /** The ISPs in each view asked about, by vintage, resolution and box. */
  areas: Lru<AreaIspsAnswer>;
  builds: Builds;
  findBlock: BlockFinder;
};

export type AppEnv = {
  Variables: {
    requestId: string;
    /** What a route did with the request, for the log. */
    outcome?: string;
    /** How long its build took, for the log. */
    timing?: Timing;
  };
};
