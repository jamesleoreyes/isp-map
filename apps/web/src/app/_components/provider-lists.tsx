"use client";

import type { Filter, Group } from "@isp-map/core";
import type { CellIsp, PlaceOffer, SatelliteOffer } from "@isp-map/validation";
import {
  anySpeed,
  cellIspMeets,
  cellIspTiersMeet,
  fastestOf,
  offerMeets,
} from "../_lib/offers";
import { missOf, type Quote, quoteFor, withinLimit } from "../_lib/prices";
import { useMaxPrice } from "../_lib/use-max-price";
import { usePrices } from "../_lib/use-prices";
import { FilterSplit } from "./filter-split";
import {
  CellIspRow,
  fastestFirst,
  OfferRow,
  SatelliteRow,
} from "./provider-rows";

/**
 * How each list reads a provider's price: its quote in the groups it
 * offers, whether it's within the price limit, and, sorted by price, its
 * rank.
 */
function usePricing<T>(
  filter: Filter,
  ispOf: (item: T) => number,
  groupsOf: (item: T) => Group[],
  byPrice: boolean,
) {
  const prices = usePrices();
  const [limit] = useMaxPrice();
  const quote = (item: T): Quote | null =>
    quoteFor(prices.get(ispOf(item)), filter, groupsOf(item));
  const within = (item: T) =>
    withinLimit(prices.get(ispOf(item)), filter, groupsOf(item), limit);
  const rank = byPrice
    ? (item: T) => quote(item)?.plan.monthly ?? null
    : undefined;
  return { limit, quote, within, rank };
}

type ListProps = { filter: Filter; byPrice?: boolean };

const cellGroups = (isp: CellIsp) => isp.offers.map((offer) => offer.group);

/**
 * A hexagon's providers the fastest first, as an address's offers come: by
 * the fastest tiers their homes get, then by how many homes get them. No
 * cell has a billion homes, so the tiers always come first.
 */
function fastest(isp: CellIsp): number {
  const best = fastestFirst(isp.offers)[0];
  if (!best) return 0;
  const { down, up, homes } = fastestOf(best);
  return -((down * 10 + up) * 1e9 + homes);
}

const offerGroups = (offer: { group: Group | null }) =>
  offer.group ? [offer.group] : [];

/** A cell's providers, the fastest first: those that meet the filter, then those that don't. */
export function CellIspList({
  isps,
  of,
  filter,
  byPrice = false,
}: ListProps & { isps: readonly CellIsp[]; of: number | null }) {
  const { limit, quote, within, rank } = usePricing(
    filter,
    (isp: CellIsp) => isp.isp.id,
    cellGroups,
    byPrice,
  );
  return (
    <FilterSplit
      items={isps}
      filter={filter}
      limit={limit}
      rank={rank ?? fastest}
      missOf={(isp) =>
        missOf(
          cellIspMeets(isp, filter),
          cellIspTiersMeet(isp, anySpeed(filter)),
          within(isp),
        )
      }
    >
      {(isp, meets) => (
        <CellIspRow
          key={isp.isp.id}
          isp={isp}
          of={of}
          meets={meets}
          quote={quote(isp)}
          filter={filter}
        />
      )}
    </FilterSplit>
  );
}

/** A place's offers: those that meet the filter, then those that don't. */
export function OfferList({
  offers,
  of,
  filter,
  byPrice = false,
}: ListProps & { offers: readonly PlaceOffer[]; of: number }) {
  const { limit, quote, within, rank } = usePricing(
    filter,
    (offer: PlaceOffer) => offer.isp.id,
    offerGroups,
    byPrice,
  );
  return (
    <FilterSplit
      items={offers}
      filter={filter}
      limit={limit}
      rank={rank}
      missOf={(offer) =>
        missOf(
          offerMeets(offer, filter),
          offerMeets(offer, anySpeed(filter)),
          within(offer),
        )
      }
    >
      {(offer, meets) => (
        <OfferRow
          key={`${offer.isp.id}-${offer.tech}`}
          offer={offer}
          of={of}
          meets={meets}
          quote={quote(offer)}
        />
      )}
    </FilterSplit>
  );
}

/** A place's satellite offers: those that meet the filter, then those that don't. */
export function SatelliteList({
  offers,
  filter,
  byPrice = false,
}: ListProps & { offers: readonly SatelliteOffer[] }) {
  const { limit, quote, within, rank } = usePricing(
    filter,
    (offer: SatelliteOffer) => offer.isp.id,
    offerGroups,
    byPrice,
  );
  return (
    <FilterSplit
      items={offers}
      filter={filter}
      limit={limit}
      rank={rank}
      missOf={(offer) =>
        missOf(
          offerMeets(offer, filter),
          offerMeets(offer, anySpeed(filter)),
          within(offer),
        )
      }
    >
      {(offer, meets) => (
        <SatelliteRow
          key={`${offer.isp.id}-${offer.tech}`}
          offer={offer}
          meets={meets}
          quote={quote(offer)}
        />
      )}
    </FilterSplit>
  );
}
