import type { Filter } from "@isp-map/core";
import type { CellAnswer, CellIsp, LookupAnswer } from "@isp-map/validation";
import {
  cellIspMeets,
  offerMeets,
  offerSpeed,
  shortPercent,
  tierSpeed,
} from "./offers.ts";

/** A provider as the comparison lists it: its name, its fastest, and whether it meets the filter there. */
export type Provider = { name: string; speed: string; meets: boolean };

/**
 * A place, as the comparison sets it beside others: its homes; for a
 * hexagon how many of them can get the filter, and for an address whether
 * its homes can; the fastest service reported; and its ground providers,
 * the fastest first.
 */
export type Summary = {
  homes: number;
  reach: { by: "share"; matched: number } | { by: "address"; meets: boolean };
  fastest: string | null;
  providers: Provider[];
};

/** An address's offers, one line to each provider, at its fastest; it meets the filter if any of its offers does. */
export function placeSummary(answer: LookupAnswer, filter: Filter): Summary {
  const providers = new Map<number, Provider>();
  // The offers come the fastest first.
  for (const offer of answer.offers) {
    const meets = offerMeets(offer, filter);
    const known = providers.get(offer.isp.id);
    if (known) {
      known.meets ||= meets;
      continue;
    }
    providers.set(offer.isp.id, {
      name: offer.isp.name,
      speed: offerSpeed(offer.maxDown, offer.maxUp),
      meets,
    });
  }
  const list = [...providers.values()];
  return {
    homes: answer.place.homes,
    reach: { by: "address", meets: list.some((p) => p.meets) },
    fastest: list[0]?.speed ?? null,
    providers: list,
  };
}

/** A provider's best tiers in a hexagon: the fastest download any of its offers reaches, then upload. */
function bestTiers(isp: CellIsp): { down: number; up: number } {
  let best = { down: 0, up: 0 };
  for (const { down, up } of isp.offers) {
    if (down > best.down || (down === best.down && up > best.up)) {
      best = { down, up };
    }
  }
  return best;
}

/** A hexagon's ground providers, the fastest first, and the share of its homes that can get the filter. */
export function cellSummary(answer: CellAnswer, filter: Filter): Summary {
  const ranked = answer.isps
    .map((isp) => ({ isp, best: bestTiers(isp) }))
    .sort((a, b) => b.best.down - a.best.down || b.best.up - a.best.up);
  const providers = ranked.map(({ isp, best }) => ({
    name: isp.isp.name,
    speed: tierSpeed(best.down, best.up),
    meets: cellIspMeets(isp, filter),
  }));
  return {
    homes: answer.cell.homes,
    reach: { by: "share", matched: answer.cell.matched },
    fastest: providers[0]?.speed ?? null,
    providers,
  };
}

/**
 * A place in a few words, for its tab: how much of it can get the filter,
 * a hexagon's share or whether an address's homes can, and its fastest
 * download. "96% · 2 Gig+", "Yes · 5 Gbps".
 */
export function summaryWords(summary: Summary): string {
  const reach =
    summary.reach.by === "share"
      ? shortPercent(summary.reach.matched, summary.homes)
      : summary.reach.meets
        ? "Yes"
        : "No";
  const down = summary.fastest?.split(" / ")[0];
  return down ? `${reach} · ${down}` : reach;
}
