import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { shortDetail, typedParts } from "./place-text.ts";

describe("shortDetail", () => {
  it("writes the state as its code when there's more to the line", () => {
    assert.equal(
      shortDetail("Raleigh, North Carolina 27601", "NC"),
      "Raleigh, NC 27601",
    );
    assert.equal(shortDetail("Raleigh, North Carolina", "NC"), "Raleigh, NC");
  });

  it("keeps a state named alone", () => {
    assert.equal(shortDetail("North Carolina", "NC"), "North Carolina");
  });

  it("shortens the state, not a city named for it", () => {
    assert.equal(
      shortDetail("New York, New York 10001", "NY"),
      "New York, NY 10001",
    );
  });

  it("leaves a line alone without a known state in it", () => {
    assert.equal(shortDetail("Raleigh 27601", "NC"), "Raleigh 27601");
    assert.equal(shortDetail("Somewhere", null), "Somewhere");
  });
});

/** The parts as text with the typed runs in brackets, which reads easily. */
const marked = (name: string, query: string) =>
  typedParts(name, query)
    .map((part) => (part.typed ? `[${part.text}]` : part.text))
    .join("");

describe("typedParts", () => {
  it("marks the start of each word typed, in order", () => {
    assert.equal(
      marked("1 East Edenton Street", "1 east ed"),
      "[1] [East] [Ed]enton Street",
    );
  });

  it("marks nothing past a word that doesn't match", () => {
    assert.equal(
      marked("1 East Denton Street", "1 east ed"),
      "[1] [East] Denton Street",
    );
  });

  it("finds a word typed further along the name", () => {
    assert.equal(marked("Raleigh", "ral"), "[Ral]eigh");
    assert.equal(
      marked("520 North Bloodworth Street", "520 n bloodworth st"),
      "[520] [N]orth [Bloodworth] [St]reet",
    );
  });

  it("marks a word Mapbox shortens, as all of it", () => {
    assert.equal(
      marked("1 E Edgerton St", "1 east ed"),
      "[1] [E] [Ed]gerton St",
    );
    assert.equal(marked("10 Main St", "10 main street"), "[10] [Main] [St]");
  });

  it("marks a word in full over one that shortens it", () => {
    assert.equal(marked("1 E Edenton St", "1 eden"), "[1] E [Eden]ton St");
  });

  it("never takes a house number for part of a longer one", () => {
    assert.equal(marked("1 Main Street", "123 main"), "1 Main Street");
  });

  it("keeps the whole name, marking none of it, when nothing matches", () => {
    const whole = [{ text: "Durham", at: 0, typed: false }];
    assert.deepEqual(typedParts("Durham", "zzz"), whole);
    assert.deepEqual(typedParts("Durham", ""), whole);
  });
});
