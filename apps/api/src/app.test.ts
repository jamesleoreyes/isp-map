import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { gunzipSync } from "node:zlib";
import { profileFromOffers, TECH } from "@isp-map/core";
import type { Db } from "@isp-map/db";
import { createTestDb, createTestVintage } from "@isp-map/db/testing";
import { pricesAnswer } from "@isp-map/validation";
import { VectorTile } from "@mapbox/vector-tile";
import { cellToLatLng, latLngToCell } from "h3-js";
import Pbf from "pbf";
import { z } from "zod/mini";
import { createApp } from "./app.ts";
import { CELLS_LAYER } from "./lib/mvt.ts";
import type { Where } from "./lib/reporter.ts";

let db: Db;
let close: () => Promise<void>;
let app: ReturnType<typeof createApp>;

// One res-8 cell in Providence with 10 homes: 6 on fiber, 4 on DSL only.
// Ripple Fiber (777) reaches the 6 fiber homes; Cable Co (888) reaches 2 of
// them and 2 of the DSL homes, so the two together reach 8, not 10.
const CELL = latLngToCell(41.8236, -71.4222, 8);
const fiber = profileFromOffers([
  { tech: TECH.fiber, down: 1000, up: 1000, lowLatency: true },
]);
const dsl = profileFromOffers([
  { tech: TECH.copper, down: 25, up: 3, lowLatency: true },
]);
const cable = profileFromOffers([
  { tech: TECH.cable, down: 300, up: 20, lowLatency: true },
]);

before(async () => {
  ({ db, close } = await createTestDb());
  const id = BigInt(`0x${CELL}`);
  await createTestVintage(db, "2025-06", {
    cells: [`(${id}, 10)`],
    coverage: [
      `(${id}, 0, ${fiber}, 6)`,
      `(${id}, 0, ${dsl}, 4)`,
      `(${id}, 777, ${fiber}, 6)`,
      `(${id}, 888, ${cable}, 4)`,
    ],
    isps: [
      `(777, 'Ripple Fiber', 'ripple-fiber', 'Ripple Fiber', 6, 1, false)`,
      `(888, 'Cable Co', 'cable-co', 'Cable Co', 4, 2, false)`,
    ],
    mixes: [
      `(1, 777, ${fiber})`,
      `(2, 777, ${fiber})`,
      `(2, 888, ${cable})`,
      `(3, 888, ${cable})`,
    ],
    cell_mixes: [`(${id}, 1, 4)`, `(${id}, 2, 2)`, `(${id}, 3, 2)`],
  });
  app = createApp({ db, webOrigins: ["http://localhost:3000"] });
});

after(async () => close());

/** The zoom-z tile over the cell. */
function tileOver(z: number): [number, number] {
  const [lat, lng] = cellToLatLng(CELL);
  const n = 2 ** z;
  const x = Math.floor(((lng + 180) / 360) * n);
  const rad = (lat * Math.PI) / 180;
  const y = Math.floor(
    ((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2) * n,
  );
  return [x, y];
}

async function cellIn(z: number, query = "") {
  const [x, y] = tileOver(z);
  const res = await app.request(
    `/v1/2025-06/tiles/${z}/${x}/${y}.mvt?${query}`,
    { headers: { "Accept-Encoding": "gzip" } },
  );
  assert.equal(res.status, 200);
  assert.equal(res.headers.get("Content-Encoding"), "gzip");
  assert.match(res.headers.get("Cache-Control") ?? "", /immutable/);
  const bytes = gunzipSync(new Uint8Array(await res.arrayBuffer()));
  const layer = new VectorTile(new Pbf(bytes)).layers[CELLS_LAYER];
  assert.ok(layer, "the tile has the cells layer");
  for (let i = 0; i < layer.length; i++) {
    const props = layer.feature(i).properties;
    if (props.h3 === CELL) return props;
  }
  return null;
}

test("/healthz answers without the database", async () => {
  const res = await app.request("/healthz");
  assert.equal(res.status, 200);
});

test("/v1/meta names the live release", async () => {
  const res = await app.request("/v1/meta");
  assert.deepEqual(await res.json(), {
    vintage: { id: "2025-06", asOf: "2025-06-30" },
  });
});

test("a GET answer is the same for every site, so a shared cache can keep it", async () => {
  for (const origin of [undefined, "https://elsewhere.example"]) {
    const res = await app.request("/v1/meta", {
      headers: origin ? { Origin: origin } : {},
    });
    assert.equal(res.headers.get("Access-Control-Allow-Origin"), "*");
    assert.doesNotMatch(res.headers.get("Vary") ?? "", /Origin/);
  }
});

test("a lookup's preflight is allowed only from the site", async () => {
  const preflight = (origin: string) =>
    app.request("/v1/2025-06/lookup", {
      method: "OPTIONS",
      headers: {
        Origin: origin,
        "Access-Control-Request-Method": "POST",
        "Access-Control-Request-Headers": "Content-Type",
      },
    });
  const ours = await preflight("http://localhost:3000");
  assert.equal(
    ours.headers.get("Access-Control-Allow-Origin"),
    "http://localhost:3000",
  );
  const theirs = await preflight("https://elsewhere.example");
  assert.equal(theirs.headers.get("Access-Control-Allow-Origin"), null);
});

test("any site's preflight for a GET is allowed", async () => {
  const res = await app.request("/v1/prices", {
    method: "OPTIONS",
    headers: {
      Origin: "https://elsewhere.example",
      "Access-Control-Request-Method": "GET",
      "Access-Control-Request-Headers": "Content-Type",
    },
  });
  assert.equal(res.status, 204);
  assert.equal(res.headers.get("Access-Control-Allow-Origin"), "*");
  assert.match(
    res.headers.get("Access-Control-Allow-Headers") ?? "",
    /content-type/i,
  );
});

test("the ISPs come with their groups", async () => {
  const res = await app.request("/v1/2025-06/isps");
  const body = (await res.json()) as { slug: string; groups: string[] }[];
  assert.deepEqual(body[0], {
    id: 777,
    name: "Ripple Fiber",
    slug: "ripple-fiber",
    homes: 6,
    groups: ["fiber"],
    isSatellite: false,
  });
});

test("a street-level tile carries the cell's share of homes", async () => {
  const props = await cellIn(12);
  assert.deepEqual(props, { h3: CELL, s: 60, n: 10, m: 6, b: 5 });
  const anySpeed = await cellIn(12, "tech=dsl&down=any&up=any");
  assert.equal(anySpeed?.m, 4);
});

test("one ISP's tile counts its homes against all the cell's homes", async () => {
  const props = await cellIn(12, "isp=ripple-fiber&down=any&up=any");
  assert.equal(props?.s, 60);
});

test("several ISPs' tile counts a home they share once", async () => {
  const both = await cellIn(12, "isp=cable-co,ripple-fiber");
  assert.deepEqual(both, { h3: CELL, s: 80, n: 10, m: 8, b: 5 });
  const cableOnly = await cellIn(12, "isp=cable-co");
  assert.equal(cableOnly?.m, 4);
});

test("several ISPs' hexagon panel counts a home they share once", async () => {
  const res = await app.request(
    `/v1/2025-06/cells/${CELL}?isp=cable-co,ripple-fiber`,
  );
  assert.equal(res.status, 200);
  const body = (await res.json()) as {
    cell: { homes: number; matched: number };
    isps: { isp: { slug: string }; matched: number }[];
  };
  assert.equal(body.cell.homes, 10);
  assert.equal(body.cell.matched, 8);
  assert.deepEqual(
    body.isps.map((isp) => [isp.isp.slug, isp.matched]),
    [
      ["ripple-fiber", 6],
      ["cable-co", 4],
    ],
  );
});

test("unknown releases, unknown ISPs and tiles off the map are refused", async () => {
  const [x, y] = tileOver(12);
  const unknownVintage = await app.request(
    `/v1/2030-06/tiles/12/${x}/${y}.mvt`,
  );
  assert.equal(unknownVintage.status, 404);
  const unknownIsp = await app.request(
    `/v1/2025-06/tiles/12/${x}/${y}.mvt?isp=nobody`,
  );
  assert.equal(
    ((await unknownIsp.json()) as { error: string }).error,
    "UNKNOWN_ISP",
  );
  const offMap = await app.request("/v1/2025-06/tiles/2/9/1.mvt");
  assert.equal(offMap.status, 400);
});

test("every provider's labeled prices come in one answer, kept for an hour", async () => {
  const res = await app.request("/v1/prices");
  assert.equal(res.status, 200);
  assert.match(res.headers.get("Cache-Control") ?? "", /max-age=3600/);
  const body = z.safeParse(pricesAnswer, await res.json());
  assert.equal(body.success, true);
});

test("a browser on the site may draw the tiles", async () => {
  const res = await app.request("/v1/meta", {
    headers: { Origin: "http://localhost:3000" },
  });
  assert.equal(res.headers.get("Access-Control-Allow-Origin"), "*");
});

test("the ISPs in a view come with their homes there", async () => {
  const [lat, lng] = cellToLatLng(CELL);
  const bbox = [lng - 0.05, lat - 0.05, lng + 0.05, lat + 0.05]
    .map((degrees) => degrees.toFixed(5))
    .join(",");
  const res = await app.request(`/v1/2025-06/area/isps?bbox=${bbox}&z=12`);
  assert.equal(res.status, 200);
  assert.match(res.headers.get("Cache-Control") ?? "", /immutable/);
  assert.deepEqual(await res.json(), [
    { id: 777, homes: 6 },
    { id: 888, homes: 4 },
  ]);
  // Zoomed far out, the same place is read at a coarser resolution.
  const wide = await app.request(`/v1/2025-06/area/isps?bbox=${bbox}&z=3`);
  assert.deepEqual(await wide.json(), []);
});

test("a view off the map, or of an unknown release, is refused", async () => {
  const flipped = await app.request(
    "/v1/2025-06/area/isps?bbox=-71.3,41.8,-71.5,41.9&z=10",
  );
  assert.equal(flipped.status, 400);
  const unknown = await app.request(
    "/v1/2019-06/area/isps?bbox=-71.5,41.8,-71.3,41.9&z=10",
  );
  assert.equal(unknown.status, 404);
});

test("an unexpected error answers 500, and is reported by its route, never its path", async () => {
  const broken = await createTestDb();
  await broken.close();
  const reports: { error: unknown; where: Where }[] = [];
  const failing = createApp({
    db: broken.db,
    webOrigins: ["http://localhost:3000"],
    report: (error, where) => reports.push({ error, where }),
  });
  const res = await failing.request("/v1/2025-06/tiles/12/1205/1514.mvt");
  assert.equal(res.status, 500);
  assert.equal(res.headers.get("Cache-Control"), "no-store");
  assert.equal(reports.length, 1);
  assert.ok(reports[0]?.error instanceof Error);
  assert.deepEqual(reports[0]?.where, {
    requestId: res.headers.get("X-Request-Id"),
    method: "GET",
    route: "/v1/:vintage/tiles/:z/:x/:y",
  });
});
