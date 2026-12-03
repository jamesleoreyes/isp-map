import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import type { Db } from "@isp-map/db";
import { createTestDb } from "@isp-map/db/testing";
import { apiError } from "@isp-map/validation";
import { type AppOptions, createApp, type LogEntry } from "./app.ts";
import { kindOf } from "./middleware/limits.ts";

let db: Db;
let close: () => Promise<void>;

before(async () => {
  ({ db, close } = await createTestDb());
});

after(async () => close());

const SECRET = "a".repeat(64);
const ONCE = { limit: 1, windowMs: 60_000 };
// A tile of no release loaded: refused, but asked for all the same.
const TILE = "/v1/2025-06/tiles/12/1205/1514.mvt";

function appWith(options: Partial<AppOptions> = {}) {
  const logs: LogEntry[] = [];
  const app = createApp({
    db,
    webOrigins: ["http://localhost:3000"],
    log: (entry) => logs.push(entry),
    ...options,
  });
  return { app, logs };
}

/** A request from one caller, as Cloudflare names it. */
const from = (caller: string) => ({
  headers: { "CF-Connecting-IP": caller },
});

const lookup = (body: string) => ({
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body,
});

test("a request's kind is read from its method and path", () => {
  assert.equal(kindOf("GET", "/v1/2025-06/tiles/12/1205/1514.mvt"), "tiles");
  assert.equal(kindOf("POST", "/v1/2025-06/lookup"), "lookups");
  assert.equal(kindOf("GET", "/v1/2025-06/area/isps"), "reads");
  assert.equal(kindOf("GET", "/v1/2025-06/cells/882a100d2dfffff"), "reads");
  assert.equal(kindOf("GET", "/v1/meta"), "reads");
});

test("each kind of request has its own allowance, for each caller", async () => {
  const { app, logs } = appWith({ limits: { tiles: ONCE, reads: ONCE } });
  assert.notEqual((await app.request(TILE, from("a"))).status, 429);
  const refused = await app.request(TILE, from("a"));
  assert.equal(refused.status, 429);
  assert.equal(refused.headers.get("Retry-After"), "60");
  assert.deepEqual(
    await refused.json(),
    apiError("rateLimited", { retryAfter: 60 }),
  );
  assert.equal(logs.at(-1)?.outcome, "rateLimited");
  assert.equal(
    (await app.request("/v1/prices", from("a"))).status,
    200,
    "a read isn't counted with the tiles",
  );
  assert.equal((await app.request("/v1/prices", from("a"))).status, 429);
  assert.notEqual(
    (await app.request(TILE, from("b"))).status,
    429,
    "another caller has its own count",
  );
  for (let i = 0; i < 3; i++) {
    assert.equal((await app.request("/healthz", from("a"))).status, 200);
  }
});

test("only a request with Cloudflare's secret is answered, but /healthz", async () => {
  const { app, logs } = appWith({ originSecret: SECRET });
  const bare = await app.request("/v1/prices");
  assert.equal(bare.status, 403);
  assert.deepEqual(await bare.json(), apiError("forbidden"));
  assert.equal(logs.at(-1)?.outcome, "forbidden");
  const wrong = await app.request("/v1/prices", {
    headers: { "X-Origin-Auth": "b".repeat(64) },
  });
  assert.equal(wrong.status, 403);
  const short = await app.request("/v1/prices", {
    headers: { "X-Origin-Auth": SECRET.slice(1) },
  });
  assert.equal(short.status, 403);
  const right = await app.request("/v1/prices", {
    headers: { "X-Origin-Auth": SECRET },
  });
  assert.equal(right.status, 200);
  assert.equal((await app.request("/healthz")).status, 200, "Render asks it");
  const open = appWith().app;
  assert.equal(
    (await open.request("/v1/prices")).status,
    200,
    "with no secret, as locally, the API answers anyone",
  );
});

test("every error says no-store, so no cache keeps it", async () => {
  const { app } = appWith();
  const limited = appWith({ limits: { reads: ONCE } }).app;
  const answers = [
    await app.request("/v1/2025-06/tiles/2/9/1.mvt"),
    await app.request("/v1/2025-06/lookup", lookup("{ not json")),
    await app.request("/v1/2025-06/lookup", lookup("x".repeat(2_000))),
    await app.request("/v1/nowhere"),
    await app.request("/v1/2030-06/isps"),
    await limited.request("/v1/prices"),
    await limited.request("/v1/prices"),
    await appWith({ originSecret: SECRET }).app.request("/v1/meta"),
  ];
  const gone = await createTestDb();
  await gone.close();
  answers.push(await appWith({ db: gone.db }).app.request("/v1/meta"));

  const errors = answers.filter((res) => res.status >= 400);
  assert.deepEqual(
    errors.map((res) => res.status),
    [400, 400, 413, 404, 404, 429, 403, 500],
  );
  for (const res of errors) {
    assert.equal(res.headers.get("Cache-Control"), "no-store", res.url);
    const body = (await res.json()) as { status: string; code: number };
    assert.equal(body.status, "error");
    assert.equal(body.code, res.status);
  }
});
