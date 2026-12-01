import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { gunzipSync } from "node:zlib";
import { profileFromOffers, TECH } from "@isp-map/core";
import type { Db } from "@isp-map/db";
import { createTestDb, createTestVintage } from "@isp-map/db/testing";
import { VectorTile } from "@mapbox/vector-tile";
import { cellToLatLng, latLngToCell } from "h3-js";
import Pbf from "pbf";
import { createApp } from "./app.ts";
import { CELLS_LAYER } from "./lib/mvt.ts";

let db: Db;
let close: () => Promise<void>;
let app: ReturnType<typeof createApp>;

// One res-8 cell in Providence with 10 homes: 6 on fiber, 4 on DSL only.
const CELL = latLngToCell(41.8236, -71.4222, 8);
const fiber = profileFromOffers([
  { tech: TECH.fiber, down: 1000, up: 1000, lowLatency: true },
]);
const dsl = profileFromOffers([
  { tech: TECH.copper, down: 25, up: 3, lowLatency: true },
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
    ],
    isps: [
      `(777, 'Ripple Fiber', 'ripple-fiber', 'Ripple Fiber', 6, 1, false)`,
    ],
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

test("a browser on the site may draw the tiles", async () => {
  const res = await app.request("/v1/meta", {
    headers: { Origin: "http://localhost:3000" },
  });
  assert.equal(
    res.headers.get("Access-Control-Allow-Origin"),
    "http://localhost:3000",
  );
});

test("the ISPs in a view come with their homes there", async () => {
  const [lat, lng] = cellToLatLng(CELL);
  const bbox = [lng - 0.05, lat - 0.05, lng + 0.05, lat + 0.05]
    .map((degrees) => degrees.toFixed(5))
    .join(",");
  const res = await app.request(`/v1/2025-06/area/isps?bbox=${bbox}&z=12`);
  assert.equal(res.status, 200);
  assert.match(res.headers.get("Cache-Control") ?? "", /immutable/);
  assert.deepEqual(await res.json(), [{ id: 777, homes: 6 }]);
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
