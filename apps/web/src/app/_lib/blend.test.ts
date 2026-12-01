import assert from "node:assert/strict";
import { test } from "node:test";
import { crossFade, easeInOut, fillOpacityAt } from "./blend.ts";

/** One channel drawn by a lower layer, then an upper one, over the land. */
const over = (
  land: number,
  lower: [number, number],
  upper: [number, number],
) => {
  const under = lower[0] * lower[1] + land * (1 - lower[1]);
  return upper[0] * upper[1] + under * (1 - upper[1]);
};

const close = (actual: number, expected: number) =>
  assert.ok(Math.abs(actual - expected) < 1e-9, `${actual} is not ${expected}`);

test("the copies blend to exactly the mix of their colors, whichever is on top", () => {
  const alpha = 0.7;
  const land = 0.9;
  const [before, after] = [0.2, 0.6];
  const alone = (color: number) => color * alpha + land * (1 - alpha);
  for (const t of [0, 0.25, 0.5, 0.75, 1]) {
    const mix = alone(before) * (1 - t) + alone(after) * t;
    const top = crossFade(t, alpha, true);
    close(over(land, [before, top.outgoing], [after, top.incoming]), mix);
    const bottom = crossFade(t, alpha, false);
    close(over(land, [after, bottom.incoming], [before, bottom.outgoing]), mix);
  }
});

test("a fade starts with the old copy alone and ends with the new one alone", () => {
  assert.deepEqual(crossFade(0, 0.7, true), { incoming: 0, outgoing: 0.7 });
  close(crossFade(1, 0.7, true).incoming, 0.7);
  close(crossFade(1, 0.7, true).outgoing, 0);
  close(crossFade(0, 0.7, false).incoming, 0);
  close(crossFade(1, 0.7, false).incoming, 0.7);
});

test("the cells' opacity follows the zoom between its two stops", () => {
  assert.equal(fillOpacityAt(2), 0.85);
  close(fillOpacityAt(8), 0.725);
  assert.equal(fillOpacityAt(14), 0.6);
  assert.equal(easeInOut(0), 0);
  close(easeInOut(0.5), 0.5);
  close(easeInOut(1), 1);
});
