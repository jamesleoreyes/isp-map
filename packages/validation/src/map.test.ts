import assert from "node:assert/strict";
import { test } from "node:test";
import { DEFAULT_FILTER, filterQuery as writeFilter } from "@isp-map/core";
import { z } from "zod/mini";
import { areaQuery, filterQuery, tileParams } from "./map.ts";

function readQuery(query: string) {
  return z.safeParse(
    filterQuery,
    Object.fromEntries(new URLSearchParams(query)),
  );
}

test("a filter the site writes is read back as the same filter", () => {
  const filter = {
    ...DEFAULT_FILTER,
    tech: ["fiber" as const],
    down: 5,
    up: 4,
    lowLatency: true,
    isps: ["att", "google-fiber"],
  };
  const read = readQuery(writeFilter(filter));
  assert.equal(read.success, true);
  assert.deepEqual(read.data, filter);
});

test("no filter at all is the default", () => {
  assert.deepEqual(readQuery("").data, { ...DEFAULT_FILTER });
});

test("a filter the site would never write is refused", () => {
  assert.equal(readQuery("down=300").success, false);
  assert.equal(readQuery("tech=fiber,wifi").success, false);
  assert.equal(readQuery("isp=Bad Slug").success, false);
  assert.equal(readQuery("isp=att,,spectrum").success, false);
  const many = Array.from({ length: 11 }, (_, i) => `isp-${i}`).join(",");
  assert.equal(readQuery(`isp=${many}`).success, false);
  assert.equal(readQuery("ll=yes").success, false);
});

test("a tile's address is read, and tiles off the map are refused", () => {
  const ok = z.safeParse(tileParams, {
    vintage: "2025-06",
    z: "10",
    x: "290",
    y: "404.mvt",
  });
  assert.deepEqual(ok.data, { vintage: "2025-06", z: 10, x: 290, y: 404 });
  for (const bad of [
    { vintage: "2025-13", z: "10", x: "1", y: "1.mvt" },
    { vintage: "2025-06", z: "17", x: "1", y: "1.mvt" },
    { vintage: "2025-06", z: "3", x: "8", y: "1.mvt" },
    { vintage: "2025-06", z: "3", x: "1", y: "1.png" },
  ]) {
    assert.equal(
      z.safeParse(tileParams, bad).success,
      false,
      JSON.stringify(bad),
    );
  }
});

test("a view reads its box and zoom", () => {
  const view = z.safeParse(areaQuery, {
    bbox: "-78.7,35.7,-78.5,35.9",
    z: "11.5",
  });
  assert.ok(view.success);
  assert.deepEqual(view.data, {
    west: -78.7,
    south: 35.7,
    east: -78.5,
    north: 35.9,
    zoom: 11.5,
  });
});

test("a view that isn't a box on the map is refused", () => {
  for (const bbox of [
    "-78.5,35.7,-78.7,35.9",
    "-190,0,1,1",
    "1,2,3",
    "a,b,c,d",
  ]) {
    assert.ok(!z.safeParse(areaQuery, { bbox, z: "8" }).success, bbox);
  }
  assert.ok(!z.safeParse(areaQuery, { bbox: "0,0,1,1", z: "30" }).success);
});
