import { DOWN_THRESHOLDS, tierLabel } from "@isp-map/core";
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
