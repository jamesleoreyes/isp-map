/**
 * A part of the legend's scale the pointer is on, which the map picks out
 * by dimming every hexagon outside it: a band of shares, from and to in
 * percent; a download tier, the best a hexagon's homes reach; or every
 * tier under the filter's, the legend's grey.
 */
export type Focus =
  | { by: "share"; from: number; to: number }
  | { by: "tier"; tier: number }
  | { by: "under"; tier: number };

/** How many bands the share ramp splits into for the pointer: fifths. */
export const SHARE_BANDS = 5;

/**
 * The band of shares under the pointer at `fraction` of the ramp's width:
 * a fifth of the way along is 1% to 20%, the last fifth 81% to 100%. A
 * share of none has its own swatch, so the ramp's bands start at 1%.
 */
export function shareBand(fraction: number): Focus {
  const band = Math.min(
    SHARE_BANDS - 1,
    Math.max(0, Math.floor(fraction * SHARE_BANDS)),
  );
  const width = 100 / SHARE_BANDS;
  return { by: "share", from: band * width + 1, to: (band + 1) * width };
}

/** The share swatch's own: hexagons where not one home matches. */
export const NO_SHARE: Focus = { by: "share", from: 0, to: 0 };

/**
 * The hexagons a focus leaves out, as a Mapbox filter on their tiles'
 * properties: `s`, the share in percent, and `b`, the best tier.
 */
export function outsideOf(focus: Focus): unknown[] {
  if (focus.by === "share") {
    return [
      "any",
      ["<", ["get", "s"], focus.from],
      [">", ["get", "s"], focus.to],
    ];
  }
  if (focus.by === "tier") return ["!=", ["get", "b"], focus.tier];
  return [">=", ["get", "b"], focus.tier];
}

/** Whether two foci pick out the same hexagons, so the map needn't change. */
export function sameFocus(a: Focus | null, b: Focus | null): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}
