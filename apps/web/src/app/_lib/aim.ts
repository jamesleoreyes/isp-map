import { middleOfView } from "./camera.ts";
import type { Cover } from "./cover.ts";
import type { HoveredCell } from "./use-cell-hover";

/*
 * A touch screen has no pointer to hover with, so the map aims with the
 * middle of what the cards leave in view instead (use-cell-aim.ts): the
 * hexagon there is outlined and named in the legend, as the one under a
 * mouse is, and a crosshair marks the spot while the map moves.
 */

/** A point on the map, in pixels from its top left. */
export type Spot = { x: number; y: number };

/** How long the crosshair stays once the map stops, before it fades. */
export const LINGER_MS = 1000;

// The crosshair's size: with less room than this between the cards, there
// is nothing to aim at.
const LEAST_ROOM = 24;

/**
 * The cover with the legend in it, where its card lies across the foot of
 * the map, as on a narrow screen: from its top down. A sheet open over it
 * already covers more.
 */
export function withLegend(
  cover: Cover,
  legendTop: number,
  height: number,
): Cover {
  return { ...cover, bottom: Math.max(cover.bottom, height - legendTop) };
}

/**
 * Where the map aims: the middle of what the cards leave in view, to the
 * pixel, or nowhere when they leave too little of it.
 */
export function aimSpot(
  width: number,
  height: number,
  cover: Cover,
): Spot | null {
  if (width - cover.left - cover.right < LEAST_ROOM) return null;
  if (height - cover.top - cover.bottom < LEAST_ROOM) return null;
  const { x, y } = middleOfView(width, height, cover);
  return { x: Math.round(x), y: Math.round(y) };
}

export function sameSpot(a: Spot | null, b: Spot | null): boolean {
  if (!a || !b) return a === b;
  return a.x === b.x && a.y === b.y;
}

/** Whether two readings of a hexagon say the same, so the legend needn't hear it again. */
export function sameCell(
  a: HoveredCell | null,
  b: HoveredCell | null,
): boolean {
  if (!a || !b) return a === b;
  return (
    a.h3 === b.h3 &&
    a.homes === b.homes &&
    a.matched === b.matched &&
    a.share === b.share &&
    a.best === b.best
  );
}
