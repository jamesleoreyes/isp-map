import {
  type Group,
  matchesProfile,
  SLOTS,
  slotTiers,
  TERRESTRIAL_SLOTS,
  type Tiers,
} from "@isp-map/core";
import type { CellProfile } from "@isp-map/db";

/** A pair of tiers some homes reach together, and how many homes reach it. */
export type TierHomes = Tiers & { homes: number };

/**
 * What a provider offers over one slot in a cell: the best tiers any of its
 * homes there reach, which can come from different homes, then each pair
 * of tiers its homes reach together, the fastest apart from the slower.
 */
export type TierOffer = {
  group: Group;
  lowLatency: boolean;
  down: number;
  up: number;
  homes: number;
  fastest: TierHomes;
  slower: TierHomes[];
};

/** A provider in a cell: its homes, those where it meets a filter, and what it offers. */
export type CellSummary = {
  ispId: number;
  homes: number;
  matched: number;
  offers: TierOffer[];
};

/** A filter as profiles are matched against it (core's filterMask, filterMinDown, filterMinUp). */
export type ProfileMatch = { mask: number; minDown: number; minUp: number };

/** A provider's homes over one slot, counted by the pair of tiers each reaches. */
type SlotCount = {
  group: Group;
  lowLatency: boolean;
  homes: number;
  pairs: Map<number, TierHomes>;
};

const fastestFirst = (a: TierOffer, b: TierOffer) =>
  b.down - a.down || b.up - a.up || b.homes - a.homes;

/** Download first, then upload: the order the panels read speeds in. */
const fasterPair = (a: Tiers, b: Tiers) => b.down - a.down || b.up - a.up;

function addOffers(slots: Map<number, SlotCount>, row: CellProfile): void {
  for (const i of TERRESTRIAL_SLOTS) {
    const slot = SLOTS[i];
    const tiers = slotTiers(row.profile, i);
    if (!slot || tiers.down === 0) continue;
    let count = slots.get(i);
    if (!count) {
      const { group, highLatency } = slot;
      count = { group, lowLatency: !highLatency, homes: 0, pairs: new Map() };
      slots.set(i, count);
    }
    count.homes += row.homes;
    // A tier takes 3 bits, so a pair is one number.
    const key = tiers.down * 8 + tiers.up;
    const pair = count.pairs.get(key);
    if (pair) pair.homes += row.homes;
    else count.pairs.set(key, { ...tiers, homes: row.homes });
  }
}

/** A slot's count as an offer. Each count has a pair, from the row that began it. */
function offerOf(count: SlotCount): TierOffer | null {
  const pairs = [...count.pairs.values()].sort(fasterPair);
  const [fastest, ...slower] = pairs;
  if (!fastest) return null;
  return {
    group: count.group,
    lowLatency: count.lowLatency,
    down: fastest.down,
    up: Math.max(...pairs.map((pair) => pair.up)),
    homes: count.homes,
    fastest,
    slower,
  };
}

/**
 * Each provider in a cell, from its profile counts, with provider 0 for
 * every provider together. Homes where it meets the filter are counted
 * only when there is a filter to meet.
 */
export function summarizeCell(
  rows: readonly CellProfile[],
  match: ProfileMatch | null,
): Map<number, CellSummary> {
  const byIsp = new Map<
    number,
    { homes: number; matched: number; offers: Map<number, SlotCount> }
  >();
  for (const row of rows) {
    let isp = byIsp.get(row.ispId);
    if (!isp) {
      isp = { homes: 0, matched: 0, offers: new Map() };
      byIsp.set(row.ispId, isp);
    }
    isp.homes += row.homes;
    if (
      match &&
      matchesProfile(row.profile, match.mask, match.minDown, match.minUp)
    ) {
      isp.matched += row.homes;
    }
    addOffers(isp.offers, row);
  }
  const summaries = new Map<number, CellSummary>();
  for (const [ispId, isp] of byIsp) {
    summaries.set(ispId, {
      ispId,
      homes: isp.homes,
      matched: isp.matched,
      offers: [...isp.offers.values()]
        .flatMap((count) => offerOf(count) ?? [])
        .sort(fastestFirst),
    });
  }
  return summaries;
}

/** The ground providers of a cell, leaving out every-provider-together (0). */
export function cellIsps(summaries: Map<number, CellSummary>): CellSummary[] {
  return [...summaries.values()].filter((summary) => summary.ispId !== 0);
}
