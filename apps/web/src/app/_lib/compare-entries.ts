import {
  DOWN_THRESHOLDS,
  type Filter,
  type Group,
  type ProviderPrices,
  tierFloor,
  UP_THRESHOLDS,
} from "@isp-map/core";
import type {
  CellAnswer,
  CellIsp,
  LookupAnswer,
  PlaceOffer,
  SatelliteOffer,
} from "@isp-map/validation";
import {
  anySpeed,
  cellIspMeets,
  cellIspTiersMeet,
  fastestOf,
  offerMeets,
} from "./offers.ts";
import {
  type Miss,
  missOf,
  type Quote,
  quoteFor,
  withinLimit,
} from "./prices.ts";

/** What a place compared offers, once it's in: a hexagon's answer, or an address's lookup. */
export type Answer =
  | { kind: "cell"; data: CellAnswer }
  | { kind: "place"; data: LookupAnswer };

/** A provider, as the comparison names it. */
export type Isp = CellIsp["isp"];

/**
 * One provider at one place, as the comparison shows it there: a
 * hexagon's provider, or one an address has nearby, with the homes its
 * bars are out of, if it has bars; an address's offers from it; or its
 * satellite offers across the place's state.
 */
export type Entry =
  | { kind: "cell"; isp: Isp; item: CellIsp; of: number | null }
  | { kind: "offers"; isp: Isp; offers: readonly PlaceOffer[]; of: number }
  | { kind: "satellite"; isp: Isp; offers: readonly SatelliteOffer[] };

/**
 * A place's entries, for each part of the comparison: its ground
 * providers; those an address has nearby, which a hexagon, or an address
 * answered for its hexagon, has no list of; and its satellite offers,
 * while they're on their way none.
 */
export type PlaceEntries = {
  ground: Entry[];
  nearby: Entry[] | null;
  satellite: Entry[] | null;
};

/** Offers by their provider, in the order they came, which is the fastest first. */
function byProvider<T extends { isp: Isp }>(offers: readonly T[]) {
  const groups = new Map<number, { isp: Isp; offers: T[] }>();
  for (const offer of offers) {
    const group = groups.get(offer.isp.id);
    if (group) group.offers.push(offer);
    else groups.set(offer.isp.id, { isp: offer.isp, offers: [offer] });
  }
  return [...groups.values()];
}

const cellEntry = (item: CellIsp, of: number | null): Entry => ({
  kind: "cell",
  isp: item.isp,
  item,
  of,
});

function satelliteEntries(
  offers: readonly SatelliteOffer[] | undefined,
): Entry[] | null {
  if (!offers) return null;
  return byProvider(offers).map((group) => ({ kind: "satellite", ...group }));
}

/**
 * A place's entries, from its answer: a hexagon's satellite offers come
 * on their own, by its state, and an address's come in its lookup. An
 * address on no block with homes is answered for its hexagon, whose
 * providers are its own, as its panel shows them.
 */
export function placeEntries(
  answer: Answer,
  cellSatellite?: readonly SatelliteOffer[],
): PlaceEntries {
  if (answer.kind === "cell") {
    const { cell, isps } = answer.data;
    return {
      ground: isps.map((isp) => cellEntry(isp, cell.homes)),
      nearby: null,
      satellite: satelliteEntries(cellSatellite),
    };
  }
  const { place, offers, nearby, satellite } = answer.data;
  if (place.kind === "cell") {
    return {
      ground: nearby.map((isp) => cellEntry(isp, place.homes)),
      nearby: null,
      satellite: satelliteEntries(satellite),
    };
  }
  return {
    ground: byProvider(offers).map((group) => ({
      kind: "offers",
      ...group,
      of: place.homes,
    })),
    nearby: nearby.map((isp) => cellEntry(isp, null)),
    satellite: satelliteEntries(satellite),
  };
}

/** How fast a provider is at a place: the best download it reaches there, then upload, in Mbps, where a hexagon's tiers count as their slowest. */
export type Speed = { down: number; up: number };

/** Above 0 when `a` is the faster, by download, then upload. */
export function faster(a: Speed, b: Speed): number {
  return a.down - b.down || a.up - b.up;
}

function speedsOf(entry: Entry): Speed[] {
  if (entry.kind !== "cell") {
    return entry.offers.map((offer) => ({
      down: offer.maxDown,
      up: offer.maxUp,
    }));
  }
  return entry.item.offers.map((offer) => {
    const top = fastestOf(offer);
    return {
      down: tierFloor(DOWN_THRESHOLDS, top.down),
      up: tierFloor(UP_THRESHOLDS, top.up),
    };
  });
}

function groupsOf(entry: Entry): Group[] {
  if (entry.kind === "cell") return entry.item.offers.map((o) => o.group);
  return entry.offers.flatMap((offer) => (offer.group ? [offer.group] : []));
}

/** Whether an entry meets the filter, and whether it would at any speed. */
function meetsOf(entry: Entry, filter: Filter): [boolean, boolean] {
  if (entry.kind === "cell") {
    return [
      cellIspMeets(entry.item, filter),
      cellIspTiersMeet(entry.item, anySpeed(filter)),
    ];
  }
  const offers: readonly (PlaceOffer | SatelliteOffer)[] = entry.offers;
  return [
    offers.some((offer) => offerMeets(offer, filter)),
    offers.some((offer) => offerMeets(offer, anySpeed(filter))),
  ];
}

/** An entry as the comparison weighs it: why it misses the filters or the price limit, if it does; its price; and its best speed. */
export type Judged = {
  entry: Entry;
  miss: Miss | null;
  quote: Quote | null;
  best: Speed;
};

/**
 * Weighs an entry as a panel's list does: it meets if any of its offers
 * does, and its price is quoted from the plans of every group it offers.
 */
export function judge(
  entry: Entry,
  filter: Filter,
  prices: ReadonlyMap<number, ProviderPrices>,
  limit: number | null,
): Judged {
  const labels = prices.get(entry.isp.id);
  const groups = groupsOf(entry);
  const [meets, meetsAtAnySpeed] = meetsOf(entry, filter);
  const best = speedsOf(entry).reduce(
    (top, speed) => (faster(speed, top) > 0 ? speed : top),
    { down: 0, up: 0 },
  );
  return {
    entry,
    miss: missOf(
      meets,
      meetsAtAnySpeed,
      withinLimit(labels, filter, groups, limit),
    ),
    quote: quoteFor(labels, filter, groups),
    best,
  };
}
