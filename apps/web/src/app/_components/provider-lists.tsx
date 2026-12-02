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

type ListProps = {
  filter: Filter;
  byPrice?: boolean;
  /** Each provider's place in the order of the places compared, which their own lists keep to. */
  order?: (ispId: number) => number;
};

/**
 * How each list reads a provider's price: its quote in the groups it
 * offers, whether it's within the price limit, and its rank: its place in
 * a comparison's order, while places are compared, or, sorted by price,
 * its price.
 */
function usePricing<T>(
  ispOf: (item: T) => number,
  groupsOf: (item: T) => Group[],
  { filter, byPrice = false, order }: ListProps,
) {
  const prices = usePrices();
  const [limit] = useMaxPrice();
  const quote = (item: T): Quote | null =>
    quoteFor(prices.get(ispOf(item)), filter, groupsOf(item));
  const within = (item: T) =>
    withinLimit(prices.get(ispOf(item)), filter, groupsOf(item), limit);
  let rank: ((item: T) => number | null) | undefined;
  if (order) rank = (item) => order(ispOf(item));
  else if (byPrice) rank = (item) => quote(item)?.plan.monthly ?? null;
  return { limit, quote, within, rank };
}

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
  ...list
}: ListProps & { isps: readonly CellIsp[]; of: number | null }) {
  const { filter } = list;
  const { limit, quote, within, rank } = usePricing(
    (isp: CellIsp) => isp.isp.id,
    cellGroups,
    list,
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
  ...list
}: ListProps & { offers: readonly PlaceOffer[]; of: number }) {
  const { filter } = list;
  const { limit, quote, within, rank } = usePricing(
    (offer: PlaceOffer) => offer.isp.id,
    offerGroups,
    list,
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
          isp={offer.isp}
          offers={[offer]}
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
  ...list
}: ListProps & { offers: readonly SatelliteOffer[] }) {
  const { filter } = list;
  const { limit, quote, within, rank } = usePricing(
    (offer: SatelliteOffer) => offer.isp.id,
    offerGroups,
    list,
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
          isp={offer.isp}
          offers={[offer]}
          meets={meets}
          quote={quote(offer)}
        />
      )}
    </FilterSplit>
  );
}
