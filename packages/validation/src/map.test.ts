import assert from "node:assert/strict";
import { test } from "node:test";
import { DEFAULT_FILTER, filterQuery as writeFilter } from "@isp-map/core";
import { z } from "zod/mini";
import { filterQuery, tileParams } from "./map.ts";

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
    isp: "google-fiber",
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
