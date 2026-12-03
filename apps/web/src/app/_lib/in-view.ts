import type { HoveredCell } from "./use-cell-hover";

/**
 * What the map has in view, as its tiles tell it: whether any home there
 * matches the filter ("unknown" with no cell in view, as over the sea),
 * how many homes there are and match, and how many hexagons. A cell only
 * partly in view counts whole, so it's the view near enough.
 */
export type InView = {
  matches: "some" | "none" | "unknown";
  homes: number;
  matched: number;
  cells: number;
  /**
   * What every hexagon in view shows, while all of them show the same:
   * the share of their homes that match, as the map colors it, where each
   * has a match; and the best download tier. Either is null once two
   * hexagons differ in it.
   */
  same: { share: number | null; best: number | null };
};

export const NOTHING_IN_VIEW: InView = {
  matches: "unknown",
  homes: 0,
  matched: 0,
  cells: 0,
  same: { share: null, best: null },
};

/** Whether two readings of the view say the same, so the page needn't hear it again. */
export function sameInView(a: InView, b: InView): boolean {
  return (
    a.matches === b.matches &&
    a.homes === b.homes &&
    a.matched === b.matched &&
    a.cells === b.cells &&
    a.same.share === b.same.share &&
    a.same.best === b.same.best
  );
}

/** What every cell so far has, from what this one has: undefined before the first, null once two differ. */
function sameSoFar(
  so: number | null | undefined,
  next: number | null,
): number | null {
  if (so === undefined) return next;
  return so === next ? so : null;
}

/**
 * The view's homes, summed over the cells drawn in it. A cell that crosses
 * a tile's edge is drawn from each tile it's in, so each counts once. A
 * cell without a match is the map's grey, whatever its share, so it sets
 * the share apart from any other.
 */
export function inViewOf(cells: readonly (HoveredCell | null)[]): InView {
  const seen = new Set<string>();
  let homes = 0;
  let matched = 0;
  let share: number | null | undefined;
  let best: number | null | undefined;
  for (const cell of cells) {
    if (!cell || seen.has(cell.h3)) continue;
    seen.add(cell.h3);
    homes += cell.homes;
    matched += cell.matched;
    share = sameSoFar(share, cell.matched > 0 ? cell.share : null);
    best = sameSoFar(best, cell.best);
  }
  if (seen.size === 0) return NOTHING_IN_VIEW;
  return {
    matches: matched > 0 ? "some" : "none",
    homes,
    matched,
    cells: seen.size,
    same: { share: share ?? null, best: best ?? null },
  };
}
