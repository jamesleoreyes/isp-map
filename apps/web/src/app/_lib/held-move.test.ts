import assert from "node:assert/strict";
import { it } from "node:test";
import type { MapRef } from "react-map-gl/mapbox";
import { createHeldMove } from "./held-move.ts";

const map = {} as MapRef;

it("makes the latest pick once when its map becomes available", () => {
  const held = createHeldMove();
  const seen: MapRef[] = [];
  held.hold(() => assert.fail("the first pick was replaced"));
  held.run(null);
  held.hold((ready) => seen.push(ready));
  held.run(null);
  held.run(map);
  held.run(map);
  assert.deepEqual(seen, [map]);
});

it("lets a closed panel cancel a pick before the map loads", () => {
  const held = createHeldMove();
  held.hold(() => assert.fail("the pick was cancelled"));
  held.run(null);
  held.hold(null);
  held.run(map);
});
