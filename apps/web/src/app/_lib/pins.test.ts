import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  addPin,
  PINS_MAX,
  type Pin,
  pinOf,
  removePin,
  swapPin,
} from "./pins.ts";

const cell = (h3: string): Pin => pinOf({ kind: "cell", h3 });

describe("addPin", () => {
  it("adds a pin at the end, once", () => {
    const one = addPin([], cell("a")).pins;
    const two = addPin(one, cell("b")).pins;
    assert.deepEqual(
      two.map((pin) => pin.key),
      ["cell:a", "cell:b"],
    );
    const again = addPin(two, cell("a"));
    assert.equal(again.pins, two);
    assert.equal(again.full, false);
  });

  it("says when there's no room, and changes nothing", () => {
    let pins: readonly Pin[] = [];
    for (let i = 0; i < PINS_MAX; i += 1)
      pins = addPin(pins, cell(`${i}`)).pins;
    const more = addPin(pins, cell("more"));
    assert.equal(more.full, true);
    assert.equal(more.pins, pins);
  });

  it("keys an address by its place, and a hexagon by its cell", () => {
    const place = pinOf({
      kind: "place",
      place: {
        id: "address.1",
        name: "1 East Edenton Street",
        detail: "Raleigh, NC 27601",
        kind: "address",
        lng: -78.6,
        lat: 35.8,
        bbox: null,
        state: "NC",
      },
    });
    assert.equal(place.key, "place:address.1");
    assert.equal(cell("88abc").key, "cell:88abc");
  });
});

describe("swapPin", () => {
  it("puts the new pin in the old one's place", () => {
    const pins = [cell("a"), cell("b"), cell("c")];
    assert.deepEqual(
      swapPin(pins, "cell:b", cell("d")).map((pin) => pin.key),
      ["cell:a", "cell:d", "cell:c"],
    );
  });
});

describe("removePin", () => {
  const pins = [cell("a"), cell("b"), cell("c")];

  it("takes the pin out, and the rest move up", () => {
    assert.deepEqual(
      removePin(pins, "cell:a", null).map((pin) => pin.key),
      ["cell:b", "cell:c"],
    );
  });

  it("lets a pin waiting for room take the room it makes", () => {
    assert.deepEqual(
      removePin(pins, "cell:b", cell("d")).map((pin) => pin.key),
      ["cell:a", "cell:c", "cell:d"],
    );
  });
});
