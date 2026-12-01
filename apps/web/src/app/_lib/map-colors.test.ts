import assert from "node:assert/strict";
import { test } from "node:test";
import { mapboxColor } from "./map-colors.ts";

test("a translucent color the build wrote as hex goes to Mapbox as rgba()", () => {
  assert.equal(mapboxColor("#2731498c"), "rgba(39, 49, 73, 0.549)");
  assert.equal(mapboxColor("#FFFFFFEB"), "rgba(255, 255, 255, 0.922)");
  assert.equal(mapboxColor("#fff8"), "rgba(255, 255, 255, 0.533)");
});

test("every other color passes as it is", () => {
  assert.equal(mapboxColor("#17191c"), "#17191c");
  assert.equal(mapboxColor("#fff"), "#fff");
  assert.equal(mapboxColor("rgba(39, 49, 73, 0.55)"), "rgba(39, 49, 73, 0.55)");
  assert.equal(mapboxColor(""), "");
});
