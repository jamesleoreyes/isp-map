import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { Suggestion } from "./geocode.ts";
import { RECENT_MAX, remember } from "./recent-places.ts";

const place = (id: string): Suggestion => ({
  id,
  name: `${id} Main Street`,
  detail: "Raleigh, NC 27601",
  kind: "address",
  lng: -78.64,
  lat: 35.78,
  bbox: null,
  state: "NC",
});

const ids = (places: readonly Suggestion[]) => places.map((p) => p.id);

describe("remember", () => {
  it("puts the place picked first", () => {
    assert.deepEqual(ids(remember([place("a")], place("b"))), ["b", "a"]);
  });

  it("lists a place picked again once, at the top", () => {
    const places = [place("a"), place("b"), place("c")];
    assert.deepEqual(ids(remember(places, place("b"))), ["b", "a", "c"]);
  });

  it("keeps no more than RECENT_MAX", () => {
    let places: Suggestion[] = [];
    for (let i = 0; i < RECENT_MAX + 2; i += 1) {
      places = remember(places, place(String(i)));
    }
    assert.equal(places.length, RECENT_MAX);
    assert.equal(places[0]?.id, String(RECENT_MAX + 1));
  });
});
