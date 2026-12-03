import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  addPin,
  nextLetter,
  PINS_MAX,
  type Pin,
  pinOf,
  removePin,
  swapPin,
} from "./pins.ts";

const cell = (h3: string): Pin => pinOf({ kind: "cell", h3 });

/** Each pin as its letter and its hexagon, as "A:a". */
const named = (pins: readonly Pin[]) =>
  pins.map((pin) => `${pin.letter}:${pin.key.replace("cell:", "")}`);

/** Pins added one after another, from none. */
function added(...h3s: string[]): readonly Pin[] {
  return h3s.reduce<readonly Pin[]>(
    (pins, h3) => addPin(pins, cell(h3)).pins,
    [],
  );
}

describe("addPin", () => {
  it("adds a pin once, going by the next letter", () => {
    const two = added("a", "b");
    assert.deepEqual(named(two), ["A:a", "B:b"]);
    const again = addPin(two, cell("a"));
    assert.equal(again.pins, two);
    assert.equal(again.full, false);
  });

  it("says when there's no room, and changes nothing", () => {
    const pins = added(...Array.from({ length: PINS_MAX }, (_, i) => `${i}`));
    const more = addPin(pins, cell("more"));
    assert.equal(more.full, true);
    assert.equal(more.pins, pins);
  });

  it("fills the letter a pin taken out freed, in its letter's place", () => {
    const pins = removePin(added("a", "b", "c"), "cell:b", null);
    assert.deepEqual(named(addPin(pins, cell("d")).pins), [
      "A:a",
      "B:d",
      "C:c",
    ]);
  });

  it("keys an address by its place, and a hexagon by its cell, with no letter until it joins", () => {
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
    assert.equal(place.letter, "");
    assert.equal(cell("88abc").key, "cell:88abc");
  });
});

describe("swapPin", () => {
  it("puts the new pin in the old one's place, with its letter", () => {
    const pins = added("a", "b", "c");
    assert.deepEqual(named(swapPin(pins, "cell:c", cell("d"))), [
      "A:a",
      "B:b",
      "C:d",
    ]);
  });
});

describe("removePin", () => {
  const pins = added("a", "b", "c");

  it("takes the pin out, and the rest keep their letters", () => {
    assert.deepEqual(named(removePin(pins, "cell:b", null)), ["A:a", "C:c"]);
    assert.deepEqual(named(removePin(pins, "cell:a", null)), ["B:b", "C:c"]);
  });

  it("lets a pin waiting for room take the room it makes, and its letter", () => {
    assert.deepEqual(named(removePin(pins, "cell:b", cell("d"))), [
      "A:a",
      "B:d",
      "C:c",
    ]);
  });
});

describe("nextLetter", () => {
  it("is the first letter free, or none once they're all taken", () => {
    assert.equal(nextLetter([]), "A");
    assert.equal(nextLetter(removePin(added("a", "b"), "cell:a", null)), "A");
    assert.equal(nextLetter(added("a", "b")), "C");
    assert.equal(nextLetter(added("a", "b", "c")), null);
  });
});
