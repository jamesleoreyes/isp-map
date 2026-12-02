import { DOWN_THRESHOLDS, tierLabel } from "@isp-map/core";
import type { InView } from "./in-view";
import type { Coloring } from "./map-colors";
import { homesWord, shortPercent, tierWord } from "./offers.ts";
import type { HoveredCell } from "./use-cell-hover";

const COUNT = new Intl.NumberFormat("en-US");

/**
 * How many of a hexagon's homes match, as the legend says it: "All 422
 * homes here", "38% here · 160 of 422 homes", "None of 422 homes here".
 * One home or two are named as such.
 */
export function shareText(matched: number, homes: number): string {
  if (homes <= 0) return "No homes here";
  if (matched >= homes) {
    if (homes === 1) return "The 1 home here";
    return homes === 2
      ? "Both homes here"
      : `All ${COUNT.format(homes)} homes here`;
  }
  if (matched <= 0) {
    if (homes === 1) return "Not the 1 home here";
    return homes === 2
      ? "Neither home here"
      : `None of ${COUNT.format(homes)} homes here`;
  }
  return `${shortPercent(matched, homes)} here · ${COUNT.format(matched)} of ${homesWord(homes)}`;
}

/** The floor of a download tier, with its unit where it needs one: "25 Mbps", "1 Gig". */
function floorOf(tier: number): string {
  const label = tierLabel(DOWN_THRESHOLDS, tier);
  return label.endsWith("Gig") ? label : `${label} Mbps`;
}

/** A download tier and up, with its unit where it needs one: "100+ Mbps", "1 Gig+". */
function andUp(tier: number): string {
  const word = tierWord(DOWN_THRESHOLDS, tier);
  return word.includes("Gig") ? word : `${word} Mbps`;
}

/**
 * The best download a hexagon's homes reach, as the speed coloring shows
 * it: "Up to 100+ Mbps", "Under 25 Mbps", or under the filter's own.
 */
function bestText(best: number, minDown: number): string {
  const from = Math.max(1, minDown);
  if (best === 0) return "None of this service";
  if (best < from) return `Under ${floorOf(from)}`;
  if (best === 1) return `Under ${floorOf(2)}`;
  return `Up to ${andUp(best)}`;
}

/** What the legend says of the hexagon under the pointer, in the map's own terms. */
export function hoveredText(cell: HoveredCell, coloring: Coloring): string {
  if (coloring.by === "share") return shareText(cell.matched, cell.homes);
  const best = bestText(cell.best, coloring.minDown);
  return `${best} here · ${homesWord(cell.homes)}`;
}

/** Fewer hexagons than this all alike say little about the map. */
const ENOUGH = 10;

const EVERY = "Every hexagon in view is";

/**
 * Every hexagon in view at the same share, as the map colors it, and what
 * would set them apart. A hexagon rounds to 100% before all its homes
 * match, so it's 100% only when every home in view does.
 */
function sameShare(share: number, everyHome: boolean): string {
  if (share >= 100) {
    const all = everyHome ? "100%" : "over 99%";
    return `${EVERY} ${all}. A faster speed or fewer connection types will show where homes differ.`;
  }
  if (share <= 0) {
    return `${EVERY} under 1%. A slower speed or more connection types will show where homes differ.`;
  }
  return `${EVERY} ${share}%.`;
}

/** Every hexagon in view at the same best download, and what would set them apart. */
function sameBest(best: number, minDown: number): string | null {
  if (best < Math.max(1, minDown)) return null;
  if (best === 1) return `${EVERY} under ${floorOf(2)}.`;
  return `${EVERY} up to ${andUp(best)}. Fewer connection types will show where speeds differ.`;
}

/**
 * What the legend says, quietly, once every hexagon in view shows the
 * same, so the map is one flat color: what they show, and what would set
 * them apart. Nothing while they differ, while too few are in view to
 * mean much, or while none match, which the legend says its own way.
 */
export function sameText(inView: InView, coloring: Coloring): string | null {
  if (inView.matches !== "some" || inView.cells < ENOUGH) return null;
  const { share, best } = inView.same;
  if (coloring.by === "share") {
    if (share === null) return null;
    return sameShare(share, inView.matched >= inView.homes);
  }
  return best === null ? null : sameBest(best, coloring.minDown);
}
