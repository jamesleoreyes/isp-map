// The API's entry point: read the settings, open the database, listen.

import { readFileSync } from "node:fs";
import { createServer } from "node:https";
import { serve } from "@hono/node-server";
import { connect } from "@isp-map/db";

import { createApp, type LogEntry } from "./app.ts";
import { type Env, readEnv } from "./env.ts";
import { ProviderSnapshots } from "./lib/provider-snapshot/service.ts";
import { createReporter } from "./lib/reporter.ts";
import { createVintageCache } from "./lib/vintages.ts";

const log = (entry: LogEntry) => console.log(JSON.stringify(entry));

/** HTTPS, when the settings name a certificate and its key. */
function httpsFrom({ HTTPS_CERT, HTTPS_KEY }: Env) {
  if (!HTTPS_CERT || !HTTPS_KEY) return null;
  return {
    createServer,
    serverOptions: {
      cert: readFileSync(HTTPS_CERT),
      key: readFileSync(HTTPS_KEY),
    },
  };
}

const env = readEnv();
const https = httpsFrom(env);
const reporter = createReporter({
  dsn: env.SENTRY_DSN,
  release: env.RENDER_GIT_COMMIT,
  environment: env.NODE_ENV,
});
const { db, close } = connect(env.DATABASE_URL, (error) =>
  // Neon closed a connection nobody was using. The next query opens another.
  log({ event: "database_connection_closed", name: error.name }),
);

const snapshots = new ProviderSnapshots(db, log);
const vintages = createVintageCache(db, Date.now, (value) =>
  snapshots.activate(value),
);
const app = createApp({
  snapshots,
  vintages,
  db,
  build: { commit: env.RENDER_GIT_COMMIT },
  webOrigins: env.WEB_ORIGINS,
  originSecret: env.ORIGIN_SECRET,
  log,
  report: reporter.report,
});

// On Render, HTTPS is answered in front of the API, which listens on IPv4.
// On a developer's machine serving HTTPS itself, a phone may reach it by
// the machine's .local name over IPv6 as readily as over IPv4, so it
// listens on both, as the site's own dev server does.
const hostname = https ? "::" : "0.0.0.0";

const server = serve(
  { fetch: app.fetch, port: env.PORT, hostname, ...https },
  (address) => {
    void vintages
      .active()
      .catch(() => log({ event: "provider_snapshot_startup_failed" }));
    log({
      event: "listening",
      port: address.port,
      https: https !== null,
      // Whether only Cloudflare may reach it. Never the secret itself.
      edgeOnly: env.ORIGIN_SECRET !== undefined,
      reportsErrors: env.SENTRY_DSN !== undefined,
    });
  },
);

// Render sends SIGTERM before it replaces this version with a new one.
// Requests in flight finish, then the database connections close and the
// last reports go.
function stop(signal: string) {
  log({ event: "stopping", signal });
  server.close(async () => {
    await snapshots.close();
    await Promise.all([close(), reporter.close(2000)]);
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10_000).unref();
}
process.on("SIGTERM", () => stop("SIGTERM"));
process.on("SIGINT", () => stop("SIGINT"));
