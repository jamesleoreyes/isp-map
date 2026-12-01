import {
  DOWN_THRESHOLDS,
  type Filter,
  filterMask,
  filterMinDown,
  filterMinUp,
  formatSpeedPair,
  matchesProfile,
  packProfile,
  profileFromOffers,
  SLOTS,
  type Tiers,
  tierFloor,
  UP_THRESHOLDS,
} from "@isp-map/core";
import type { CellIsp } from "@isp-map/validation";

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
 * its matching homes. A lookup's nearby providers have only their best
 * tiers, which can come from different homes, so those are read loosely.
 */
export function cellIspMeets(isp: CellIsp, filter: Filter): boolean {
  if (isp.matched !== undefined) return isp.matched > 0;
  return cellIspTiersMeet(isp, filter);
}

/** Whether a provider's best tiers in a cell meet the filter, read loosely. */
export function cellIspTiersMeet(isp: CellIsp, filter: Filter): boolean {
  const tiers: Tiers[] = SLOTS.map(() => ({ down: 0, up: 0 }));
  for (const offer of isp.offers) {
    const slot = SLOTS.findIndex(
      (s) => s.group === offer.group && s.highLatency !== offer.lowLatency,
    );
    const t = tiers[slot];
    if (!t) continue;
    t.down = Math.max(t.down, offer.down);
    t.up = Math.max(t.up, offer.up);
  }
  return meets(packProfile(tiers), filter);
}

/**
 * An offer's speeds as a panel shows them: the fastest advertised, or
 * "Under 10/1 Mbps" for what the FCC writes as 0/0. Its files hold whole
 * Mbps and nothing between 0 and 10, so 0/0 is service slower than 10/1,
 * which the map counts as any speed.
 */
export function offerSpeed(down: number, up: number): string {
  if (down === 0 && up === 0) return "Under 10/1 Mbps";
  return `Up to ${formatSpeedPair(down, up)}`;
}

/** A tier as the panels say it: "under 25", "100+", "1 Gig+". */
export function tierWord(thresholds: readonly number[], tier: number): string {
  if (tier <= 1) return `under ${thresholds[1] ?? 0}`;
  const mbps = tierFloor(thresholds, tier);
  return mbps >= 1000 ? `${mbps / 1000} Gig+` : `${mbps}+`;
}

/** A pair of tiers without its unit, for a line that has already said Mbps: "1 Gig+ / 100+". */
function tierWords(down: number, up: number): string {
  return `${tierWord(DOWN_THRESHOLDS, down)} / ${tierWord(UP_THRESHOLDS, up)}`;
}

/** A provider's best tiers in a cell: "1 Gig+ / 100+ Mbps". */
export function tierPair(down: number, up: number): string {
  return `${tierWords(down, up)} Mbps`;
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

const moreAt = (homes: number, speed: string) =>
  `${COUNT.format(homes)} more at ${speed}`;

/**
 * What the rest of an offer's homes get, slower than its fastest: each
 * speed when there are one or two, else the one most of them get and the
 * others together. An answer from before the API counted them only says
 * they're slower.
 */
function slowerPhrases(offer: TierOffer, rest: number): string[] {
  const { slower } = offer;
  if (!slower) return [moreAt(rest, "slower speeds")];
  if (slower.length <= 2) {
    return slower.map((pair) =>
      moreAt(pair.homes, tierWords(pair.down, pair.up)),
    );
  }
  const most = slower.reduce((a, b) => (b.homes > a.homes ? b : a));
  return [
    moreAt(most.homes, tierWords(most.down, most.up)),
    moreAt(rest - most.homes, "other speeds"),
  ];
}

/**
 * How many homes get an offer's fastest tiers, then what the rest get, as
 * phrases a line runs together: "326 of 504 homes", "154 more at 1 Gig+ /
 * 500+". Without the place's homes, they're counted plainly.
 */
export function homesBySpeed(offer: TierOffer, of: number | null): string[] {
  const { homes } = fastestOf(offer);
  const count = of ? reach(homes, of) : homesWord(homes);
  const rest = offer.homes - homes;
  return rest > 0 ? [count, ...slowerPhrases(offer, rest)] : [count];
}

/** A share as a whole percent, which says 0% and 100% only when it means it. */
export function percent(part: number, whole: number): string {
  if (whole <= 0) return "0%";
  const exact = (part / whole) * 100;
  if (part > 0 && exact < 1) return "under 1%";
  if (part < whole && exact > 99) return "over 99%";
  return `${Math.round(exact)}%`;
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
