import {
  DOWN_THRESHOLDS,
  type Filter,
  filterMask,
  filterMinDown,
  filterMinUp,
  formatSpeedPair,
  matchesProfile,
  profileFromOffers,
  type Tiers,
  tierFloor,
  UP_THRESHOLDS,
} from "@isp-map/core";
import type { CellIsp } from "@isp-map/validation";
import { coverageOf } from "./coverage.ts";

type Speeds = {
  tech: number;
  maxDown: number;
  maxUp: number;
  lowLatency: boolean;
};

function meets(profile: number, filter: Filter): boolean {
  return matchesProfile(
    profile,
    filterMask(filter),
    filterMinDown(filter),
    filterMinUp(filter),
  );
}

/**
 * Whether an offer meets the filter's technologies, speeds and latency, as
 * a home on the map would. The filter's ISP only picks the map's layer, so
 * it isn't asked.
 */
export function offerMeets(offer: Speeds, filter: Filter): boolean {
  const profile = profileFromOffers([
    {
      tech: offer.tech,
      down: offer.maxDown,
      up: offer.maxUp,
      lowLatency: offer.lowLatency,
    },
  ]);
  return meets(profile, filter);
}

/** The same filter at any speed, to tell a provider that's too slow from one that's left out. */
export function anySpeed(filter: Filter): Filter {
  return { ...filter, down: 1, up: 0 };
}

/**
 * Whether a provider in a cell meets the filter. A cell's own answer counts
 * its matching homes. A lookup's nearby providers are read by the tiers
 * their homes reach.
 */
export function cellIspMeets(isp: CellIsp, filter: Filter): boolean {
  if (isp.matched !== undefined) return isp.matched > 0;
  return cellIspTiersMeet(isp, filter);
}

/**
 * Whether some of a provider's homes in a cell meet the filter, as its
 * coverage lines count them: by the download and upload each home reaches
 * together, never one home's download with another's upload. An answer
 * from before the API counted them has only the best of each, read as if
 * every home reached both. The providers the filter names aren't asked.
 */
export function cellIspTiersMeet(isp: CellIsp, filter: Filter): boolean {
  const anyProvider = { ...filter, isps: [] };
  return isp.offers.some(
    (offer) => coverageOf(offer, anyProvider, isp.isp.slug).match > 0,
  );
}

/**
 * An offer's speeds as a panel's speed column shows them: the fastest
 * advertised, or "Under 10/1 Mbps" for what the FCC writes as 0/0. Its
 * files hold whole Mbps and nothing between 0 and 10, so 0/0 is service
 * slower than 10/1, which the map counts as any speed.
 */
export function offerSpeed(down: number, up: number): string {
  if (down === 0 && up === 0) return "Under 10/1 Mbps";
  return formatSpeedPair(down, up);
}

/** A tier as the panels say it: "under 25", "100+", "1 Gig+". */
export function tierWord(thresholds: readonly number[], tier: number): string {
  if (tier <= 1) return `under ${thresholds[1] ?? 0}`;
  const mbps = tierFloor(thresholds, tier);
  return mbps >= 1000 ? `${mbps / 1000} Gig+` : `${mbps}+`;
}

/** A tier in a narrow column: "<25", "100+", "1 Gig+". */
function tierShort(thresholds: readonly number[], tier: number): string {
  return tier <= 1 ? `<${thresholds[1] ?? 0}` : tierWord(thresholds, tier);
}

/** A pair of tiers in a hexagon's speed column, in Mbps unsaid: "1 Gig+ / 100+", "<25 / <3". */
export function tierSpeed(down: number, up: number): string {
  return `${tierShort(DOWN_THRESHOLDS, down)} / ${tierShort(UP_THRESHOLDS, up)}`;
}

const COUNT = new Intl.NumberFormat("en-US");

export function homesWord(n: number): string {
  return n === 1 ? "1 home" : `${COUNT.format(n)} homes`;
}

/** "the home", or "the 18 homes", as a sentence names a place's homes. */
export function theHomes(n: number): string {
  return n === 1 ? "the home" : `the ${homesWord(n)}`;
}

/** How many of a place's homes an offer is for: "All 18 homes", "6 of 18 homes". */
export function reach(homes: number, of: number): string {
  if (of <= 0) return homesWord(homes);
  if (homes < of) return `${COUNT.format(homes)} of ${homesWord(of)}`;
  if (of === 1) return "This home";
  return of === 2 ? "Both homes" : `All ${COUNT.format(of)} homes`;
}

type TierOffer = CellIsp["offers"][number];

/**
 * The fastest tiers some of a hexagon's homes get from an offer, and how
 * many homes get them. An answer from before the API counted them has only
 * the best tiers of any home, read as if every home got them.
 */
export function fastestOf(offer: TierOffer): Tiers & { homes: number } {
  return (
    offer.fastest ?? { down: offer.down, up: offer.up, homes: offer.homes }
  );
}

/** A share as a whole percent, which says 0% and 100% only when it means it. */
export function percent(part: number, whole: number): string {
  if (whole <= 0) return "0%";
  const exact = (part / whole) * 100;
  if (part > 0 && exact < 1) return "under 1%";
  if (part < whole && exact > 99) return "over 99%";
  return `${Math.round(exact)}%`;
}

/** The same in a narrow column: "<1%", ">99%". */
export function shortPercent(part: number, whole: number): string {
  return percent(part, whole).replace("under ", "<").replace("over ", ">");
}

// The average area of a cell at each resolution the map draws, in square miles.
const CELL_SQUARE_MILES: Readonly<Record<number, number>> = {
  3: 4785,
  4: 684,
  5: 97.6,
  6: 13.9,
  7: 1.99,
  8: 0.285,
};

/** "about 0.3 sq mi", "about 14 sq mi", "about 4,800 sq mi". */
export function cellArea(resolution: number): string {
  const area = CELL_SQUARE_MILES[resolution];
  if (area === undefined) return "";
  const rounded = Number(area.toPrecision(area < 10 ? 1 : 2));
  return `about ${COUNT.format(rounded)} sq mi`;
}
