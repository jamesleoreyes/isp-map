// The API's entry point: read the settings, open the database, listen.

import { serve } from "@hono/node-server";
import { connect } from "@isp-map/db";

import { createApp, type LogEntry } from "./app.ts";
import { readEnv } from "./env.ts";

const log = (entry: LogEntry) => console.log(JSON.stringify(entry));

const env = readEnv();
const { db, close } = connect(env.DATABASE_URL, (error) =>
  // Neon closed a connection nobody was using. The next query opens another.
  log({ event: "database_connection_closed", name: error.name }),
);

const app = createApp({
  db,
  build: { commit: env.RENDER_GIT_COMMIT },
  webOrigins: env.WEB_ORIGINS,
  log,
});

const server = serve(
  { fetch: app.fetch, port: env.PORT, hostname: "0.0.0.0" },
  (address) => log({ event: "listening", port: address.port }),
);

// Render sends SIGTERM before it replaces this version with a new one.
// Requests in flight finish, then the database connections close.
function stop(signal: string) {
  log({ event: "stopping", signal });
  server.close(async () => {
    await close();
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10_000).unref();
}
process.on("SIGTERM", () => stop("SIGTERM"));
process.on("SIGINT", () => stop("SIGINT"));
