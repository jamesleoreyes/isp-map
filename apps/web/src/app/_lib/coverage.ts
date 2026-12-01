import {
  type Filter,
  filterMask,
  filterMinDown,
  filterMinUp,
  matchesProfile,
  packProfile,
  SLOTS,
  type Tiers,
} from "@isp-map/core";
import type { CellIsp } from "@isp-map/validation";

type TierOffer = CellIsp["offers"][number];

/** A pair of tiers some of an offer's homes reach together, how many do, and whether they match the filter. */
export type Pair = Tiers & { homes: number; matches: boolean };

/** An offer's homes by the tiers they reach, the fastest first, and how many of them match the filter. */
export type Coverage = { pairs: Pair[]; match: number; miss: number };

const NONE: Tiers = { down: 0, up: 0 };

/** Whether homes reaching these tiers over one slot, and nothing else, match the filter, as the map counts them. */
function pairMatches(slot: number, tiers: Tiers, filter: Filter): boolean {
  if (slot < 0) return false;
  const profile = packProfile(SLOTS.map((_, i) => (i === slot ? tiers : NONE)));
  return matchesProfile(
    profile,
    filterMask(filter),
    filterMinDown(filter),
    filterMinUp(filter),
  );
}

/**
 * An offer's homes by the tiers they reach, and how many match the filter.
 * An answer from before the API counted the pairs has only the best tiers,
 * read as if every home reached them.
 */
export function coverageOf(offer: TierOffer, filter: Filter): Coverage {
  const slot = SLOTS.findIndex(
    (s) => s.group === offer.group && s.highLatency !== offer.lowLatency,
  );
  const counted = offer.fastest
    ? [offer.fastest, ...(offer.slower ?? [])]
    : [{ down: offer.down, up: offer.up, homes: offer.homes }];
  const pairs = counted.map((pair) => ({
    ...pair,
    matches: pairMatches(slot, pair, filter),
  }));
  const match = pairs.reduce((sum, p) => sum + (p.matches ? p.homes : 0), 0);
  return { pairs, match, miss: offer.homes - match };
}
