import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { profileFromOffers, TECH } from "@isp-map/core";
import type { Db } from "@isp-map/db";
import { createTestDb, createTestVintage } from "@isp-map/db/testing";
import { cellToLatLng, latLngToCell } from "h3-js";
import { createApp, type LogEntry } from "./app.ts";
import type { GateLimits } from "./lib/gate.ts";

let db: Db;
let close: () => Promise<void>;

// One res-8 cell in Providence with 10 homes, 6 of them on Ripple Fiber.
const CELL = latLngToCell(41.8236, -71.4222, 8);
const [LAT, LNG] = cellToLatLng(CELL);
const fiber = profileFromOffers([
  { tech: TECH.fiber, down: 1000, up: 1000, lowLatency: true },
]);

before(async () => {
  ({ db, close } = await createTestDb());
  const id = BigInt(`0x${CELL}`);
  await createTestVintage(db, "2025-06", {
    cells: [`(${id}, 10)`],
    coverage: [`(${id}, 0, ${fiber}, 6)`, `(${id}, 777, ${fiber}, 6)`],
    isps: [
      `(777, 'Ripple Fiber', 'ripple-fiber', 'Ripple Fiber', 6, 1, false)`,
    ],
  });
});

after(async () => close());

/**
 * The test database, counting the queries made of it. Asked to, it holds
 * each query until it is let go, as a slow database would.
 */
function watched() {
  let queries = 0;
  let held: Promise<void> | null = null;
  let letGo = () => {};
  const watchedDb = new Proxy(db, {
    get(target, key, receiver) {
      if (key !== "execute") return Reflect.get(target, key, receiver);
      return async (query: Parameters<Db["execute"]>[0]) => {
        queries += 1;
        if (held) await held;
        return target.execute(query);
      };
    },
  });
  return {
    db: watchedDb,
    queries: () => queries,
    hold() {
      held = new Promise((settle) => {
        letGo = () => {
          held = null;
          settle();
        };
      });
    },
    letGo: () => letGo(),
  };
}

function appWith(watchedDb: Db, buildLimits?: GateLimits) {
  const logs: LogEntry[] = [];
  const app = createApp({
    db: watchedDb,
    webOrigins: ["http://localhost:3000"],
    log: (entry) => logs.push(entry),
    buildLimits,
  });
  return { app, logs };
}

/** The zoom-z tile over the cell, or the one beside it. */
function tilePath(z: number, east = 0): string {
  const n = 2 ** z;
  const x = Math.floor(((LNG + 180) / 360) * n) + east;
  const rad = (LAT * Math.PI) / 180;
  const y = Math.floor(
    ((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2) * n,
  );
  return `/v1/2025-06/tiles/${z}/${x}/${y}.mvt?isp=ripple-fiber`;
}

/** Turns of the event loop, for requests in flight to reach their builds. */
const settle = () => new Promise((done) => setTimeout(done, 20));

test("requests for one tile at once share one build", async () => {
  const watch = watched();
  const { app, logs } = appWith(watch.db);
  await app.request(tilePath(11)); // learns the vintage and its ISPs
  const before = watch.queries();
  watch.hold();
  const both = [app.request(tilePath(12)), app.request(tilePath(12))];
  await settle();
  watch.letGo();
  const answers = await Promise.all(both);
  assert.deepEqual(
    answers.map((res) => res.status),
    [200, 200],
  );
  assert.equal(watch.queries() - before, 1);
  const lines = logs.filter((line) => line.path?.toString().includes("/12/"));
  assert.deepEqual(lines.map((line) => line.outcome).sort(), [
    "built",
    "shared",
  ]);
  assert.equal(typeof lines[0]?.dbMs, "number");
  assert.match(answers[0]?.headers.get("Server-Timing") ?? "", /db;dur=/);
});

test("a tile that gets no turn is refused, to be asked for again", async () => {
  const watch = watched();
  const { app } = appWith(watch.db, { open: 1, queue: 0, waitMs: 1000 });
  await app.request(tilePath(11));
  watch.hold();
  const first = app.request(tilePath(12));
  await settle();
  const refused = await app.request(tilePath(12, 1));
  assert.equal(refused.status, 503);
  assert.equal(refused.headers.get("Retry-After"), "2");
  assert.equal(refused.headers.get("Cache-Control"), "no-store");
  assert.equal(((await refused.json()) as { error: string }).error, "BUSY");
  watch.letGo();
  assert.equal((await first).status, 200);
  const again = await app.request(tilePath(12, 1));
  assert.equal(again.status, 200, "a refused tile isn't kept");
});

test("a tile its caller leaves while it waits is never built", async () => {
  const watch = watched();
  const { app, logs } = appWith(watch.db, { open: 1, queue: 5, waitMs: 1000 });
  await app.request(tilePath(11));
  watch.hold();
  const first = app.request(tilePath(12));
  await settle();
  const before = watch.queries();
  const caller = new AbortController();
  const left = app.request(tilePath(12, 1), { signal: caller.signal });
  await settle();
  caller.abort();
  await left;
  watch.letGo();
  assert.equal((await first).status, 200);
  assert.equal(watch.queries(), before, "the tile nobody waits for");
  const line = logs.find((entry) => entry.outcome === "gone");
  assert.equal(line?.status, 499, "logged as the caller going");
});

test("the ISPs in a view are kept once asked for", async () => {
  const watch = watched();
  const { app, logs } = appWith(watch.db);
  const bbox = [LNG - 0.05, LAT - 0.05, LNG + 0.05, LAT + 0.05]
    .map((degrees) => degrees.toFixed(5))
    .join(",");
  const view = `/v1/2025-06/area/isps?bbox=${bbox}&z=12`;
  const first = await app.request(view);
  const before = watch.queries();
  const again = await app.request(view);
  assert.deepEqual(await again.json(), await first.json());
  assert.equal(watch.queries(), before);
  assert.deepEqual(
    logs.map((line) => line.outcome),
    ["built", "cached"],
  );
});
