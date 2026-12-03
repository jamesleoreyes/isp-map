import { PINS_MAX } from "./pins.ts";

// A place's column beside the map, as wide as a panel on its own, in rem.
const COLUMN = 24;
// The slot for the next place, with the panel's padding after it.
const SLOT = 3.875;

/** What the panel beside the map holds, and whether the screen has room to set places side by side. */
export type SideRoom = {
  open: boolean;
  comparing: boolean;
  /** How many places are compared. */
  count: number;
  roomy: boolean;
};

/**
 * How wide the panel beside the map is, in rem: none while it's closed. On
 * a screen without room for places side by side it's a panel's width,
 * comparing or not, with the way to start comparing on top of it. With
 * room, what's picked has the slot for the next place beside it, and
 * starting to compare keeps that width: the first place's column, then the
 * slot, a column more as each joins, until all three are side by side.
 * However wide, the page leaves the map 40rem (map-app.tsx).
 */
export function sideWidth({ open, comparing, count, roomy }: SideRoom) {
  if (!open) return 0;
  if (!roomy) return COLUMN;
  if (!comparing) return COLUMN + SLOT;
  return Math.max(count, 1) * COLUMN + (count < PINS_MAX ? SLOT : 0);
}
