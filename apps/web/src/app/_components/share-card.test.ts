import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { CARD } from "./share-colors.ts";
import { shareField } from "./share-field.ts";

const theme = readFileSync(
  new URL(import.meta.resolve("@isp-map/ui/theme.css")),
  "utf8",
);
/** A variable's first value in theme.css, which is its light one. */
const token = (name: string) =>
  new RegExp(`${name}:\\s*(#[\\da-f]+);`, "i").exec(theme)?.[1];

test("the share card's colors are theme.css's light ones", () => {
  assert.equal(CARD.paper, token("--color-paper"));
  assert.equal(CARD.ink, token("--color-ink"));
  assert.equal(CARD.slate, token("--color-slate"));
  assert.equal(CARD.signal, token("--color-signal"));
  assert.equal(CARD.none, token("--map-none"));
  assert.equal(CARD.water, token("--map-water"));
  CARD.ramp.forEach((color, at) => {
    assert.equal(color, token(`--map-ramp-${at + 1}`));
  });
});

test("the card's hexagons keep clear of its words, in the map's colors", () => {
  const layers = shareField(1200, 630);
  const colors: string[] = [CARD.none, ...CARD.ramp];
  assert.ok(layers.length > 0);
  for (const { color, d } of layers) {
    assert.ok(colors.includes(color));
    const xs = [...d.matchAll(/[ML](-?[\d.]+) /g)].map((m) => Number(m[1]));
    assert.ok(Math.min(...xs) > 700, `${color} reaches x ${Math.min(...xs)}`);
  }
  assert.deepEqual(shareField(1200, 630), layers);
});
