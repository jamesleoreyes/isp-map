// The types the app, its routes, middleware and handlers share.

import type { Db } from "@isp-map/db";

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
};

/** What the handlers are given. */
export type Deps = {
  db: Db;
  log: (entry: LogEntry) => void;
};

export type AppEnv = {
  Variables: {
    requestId: string;
    /** What a route did with the request, for the log. */
    outcome?: string;
  };
};
