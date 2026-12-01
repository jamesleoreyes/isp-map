import {
  type Group,
  matchesProfile,
  SLOTS,
  slotTiers,
  TERRESTRIAL_SLOTS,
  type Tiers,
} from "@isp-map/core";
import type { CellProfile } from "@isp-map/db";

/** The fastest tiers some homes reach together, download first, and how many homes reach them. */
export type Fastest = Tiers & { homes: number };

/**
 * What a provider offers over one slot in a cell: the best tiers any of its
 * homes there reach, which can come from different homes, and the fastest
 * that some of them reach together.
 */
export type TierOffer = {
  group: Group;
  lowLatency: boolean;
  down: number;
  up: number;
  homes: number;
  fastest: Fastest;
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

const fastestFirst = (a: TierOffer, b: TierOffer) =>
  b.down - a.down || b.up - a.up || b.homes - a.homes;

/** Counts homes into the fastest tiers: faster ones start the count over, the same ones add to it. */
function addFastest(fastest: Fastest, tiers: Tiers, homes: number): void {
  const faster = tiers.down - fastest.down || tiers.up - fastest.up;
  if (faster > 0) {
    fastest.down = tiers.down;
    fastest.up = tiers.up;
    fastest.homes = homes;
  } else if (faster === 0) {
    fastest.homes += homes;
  }
}

function addOffers(offers: Map<number, TierOffer>, row: CellProfile): void {
  for (const i of TERRESTRIAL_SLOTS) {
    const slot = SLOTS[i];
    const tiers = slotTiers(row.profile, i);
    if (!slot || tiers.down === 0) continue;
    const known = offers.get(i);
    if (known) {
      known.down = Math.max(known.down, tiers.down);
      known.up = Math.max(known.up, tiers.up);
      known.homes += row.homes;
      addFastest(known.fastest, tiers, row.homes);
    } else {
      offers.set(i, {
        group: slot.group,
        lowLatency: !slot.highLatency,
        down: tiers.down,
        up: tiers.up,
        homes: row.homes,
        fastest: { ...tiers, homes: row.homes },
      });
    }
  }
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
    { homes: number; matched: number; offers: Map<number, TierOffer> }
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
      offers: [...isp.offers.values()].sort(fastestFirst),
    });
  }
  return summaries;
}

/** The ground providers of a cell, leaving out every-provider-together (0). */
export function cellIsps(summaries: Map<number, CellSummary>): CellSummary[] {
  return [...summaries.values()].filter((summary) => summary.ispId !== 0);
}
