import type { HoveredCell } from "./use-cell-hover";

/**
 * What the map has in view, as its tiles tell it: whether any home there
 * matches the filter ("unknown" with no cell in view, as over the sea),
 * and how many homes there are and match. A cell only partly in view
 * counts whole, so it's the view near enough.
 */
export type InView = {
  matches: "some" | "none" | "unknown";
  homes: number;
  matched: number;
};

export const NOTHING_IN_VIEW: InView = {
  matches: "unknown",
  homes: 0,
  matched: 0,
};

/**
 * The view's homes, summed over the cells drawn in it. A cell that crosses
 * a tile's edge is drawn from each tile it's in, so each counts once.
 */
export function inViewOf(cells: readonly (HoveredCell | null)[]): InView {
  const seen = new Set<string>();
  let homes = 0;
  let matched = 0;
  for (const cell of cells) {
    if (!cell || seen.has(cell.h3)) continue;
    seen.add(cell.h3);
    homes += cell.homes;
    matched += cell.matched;
  }
  if (seen.size === 0) return NOTHING_IN_VIEW;
  return { matches: matched > 0 ? "some" : "none", homes, matched };
}
