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

/** Homes an answer gives no speeds for, and whether they match the filter: null where there's no telling. */
export type Unreported = { homes: number; matches: boolean | null };

/**
 * An offer's homes by the tiers they reach, the fastest first; any an
 * answer gives no speeds for; and how many match the filter, how many
 * don't, and how many are left open.
 */
export type Coverage = {
  pairs: Pair[];
  unreported: Unreported | null;
  match: number;
  miss: number;
  open: number;
};

const NONE: Tiers = { down: 0, up: 0 };
// The slowest service there is, which every offer reaches at least.
const SLOWEST: Tiers = { down: 1, up: 0 };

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
 * The homes past the fastest in an answer from after the API counted the
 * fastest tiers but before it counted the slower ones: they reach
 * something slower, and it doesn't say what. Where the filter takes even
 * the slowest service they all match; otherwise there's no telling.
 */
function unreportedOf(
  offer: TierOffer,
  slot: number,
  filter: Filter,
): Unreported | null {
  if (!offer.fastest || offer.slower) return null;
  const homes = offer.homes - offer.fastest.homes;
  if (homes <= 0) return null;
  return { homes, matches: pairMatches(slot, SLOWEST, filter) || null };
}

/**
 * An offer's homes by the tiers they reach, and how many match the filter.
 * An answer from before the API counted the pairs has only the best tiers,
 * read as if every home reached them; one from before it counted the
 * slower pairs keeps the rest of its homes, at speeds it doesn't give.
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
  const unreported = unreportedOf(offer, slot, filter);
  const open = unreported?.matches === null ? unreported.homes : 0;
  const match =
    pairs.reduce((sum, p) => sum + (p.matches ? p.homes : 0), 0) +
    (unreported?.matches ? unreported.homes : 0);
  return { pairs, unreported, match, miss: offer.homes - match - open, open };
}
