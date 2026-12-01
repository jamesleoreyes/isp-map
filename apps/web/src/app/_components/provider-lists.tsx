import type { Filter } from "@isp-map/core";
import type { CellIsp, PlaceOffer, SatelliteOffer } from "@isp-map/validation";
import {
  anySpeed,
  cellIspMeets,
  cellIspTiersMeet,
  offerMeets,
} from "../_lib/offers";
import { FilterSplit } from "./filter-split";
import { CellIspRow, OfferRow, SatelliteRow } from "./panel-parts";

/** A cell's providers: those that meet the filter, then those that don't. */
export function CellIspList({
  isps,
  of,
  filter,
}: {
  isps: readonly CellIsp[];
  of: number | null;
  filter: Filter;
}) {
  return (
    <FilterSplit
      items={isps}
      filter={filter}
      meets={(isp) => cellIspMeets(isp, filter)}
      meetsAtAnySpeed={(isp) => cellIspTiersMeet(isp, anySpeed(filter))}
    >
      {(isp) => (
        <CellIspRow key={isp.isp.id} isp={isp} of={of} filter={filter} />
      )}
    </FilterSplit>
  );
}

/** A place's offers: those that meet the filter, then those that don't. */
export function OfferList({
  offers,
  of,
  filter,
}: {
  offers: readonly PlaceOffer[];
  of: number;
  filter: Filter;
}) {
  return (
    <FilterSplit
      items={offers}
      filter={filter}
      meets={(offer) => offerMeets(offer, filter)}
      meetsAtAnySpeed={(offer) => offerMeets(offer, anySpeed(filter))}
    >
      {(offer) => (
        <OfferRow
          key={`${offer.isp.id}-${offer.tech}`}
          offer={offer}
          of={of}
          filter={filter}
        />
      )}
    </FilterSplit>
  );
}

/** A place's satellite offers: those that meet the filter, then those that don't. */
export function SatelliteList({
  offers,
  filter,
}: {
  offers: readonly SatelliteOffer[];
  filter: Filter;
}) {
  return (
    <FilterSplit
      items={offers}
      filter={filter}
      meets={(offer) => offerMeets(offer, filter)}
      meetsAtAnySpeed={(offer) => offerMeets(offer, anySpeed(filter))}
    >
      {(offer) => (
        <SatelliteRow
          key={`${offer.isp.id}-${offer.tech}`}
          offer={offer}
          filter={filter}
        />
      )}
    </FilterSplit>
  );
}
