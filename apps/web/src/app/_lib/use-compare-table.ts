"use client";

import type { Filter } from "@isp-map/core";
import type { SatelliteAnswer } from "@isp-map/validation";
import { useQueries } from "@tanstack/react-query";
import { satelliteQuery } from "./api";
import {
  type Entry,
  judge,
  type PlaceEntries,
  placeEntries,
} from "./compare-entries";
import { hasBars, mergeRows, rankOf, rowsOf, type Split } from "./compare-rows";
import { cellAreaQuery } from "./use-cell-satellite";
import type { Compared } from "./use-compared";
import { useMaxPrice } from "./use-max-price";
import { usePrices } from "./use-prices";

/**
 * The places compared, set out in rows: their ground providers, those an
 * address has nearby, and their satellite offers, each part one row to a
 * provider in one order for every place, the fastest first or the
 * cheapest. Each provider's place in that order is there for a place's
 * own lists to keep to, in tabs.
 */
export type CompareTable = {
  ground: Split;
  nearby: Split;
  satellite: Split;
  /** Whether each place's satellite offers are still on their way. */
  satelliteLoading: boolean[];
  rank: (ispId: number) => number;
  /** The price limit, which says why some providers miss. */
  limit: number | null;
  /** How many providers there are to sort, with offers still on their way counted as some, so the toggle doesn't pop in after. */
  count: number;
  /** Whether any place's providers have bars, which the key explains. */
  bars: boolean;
};

/**
 * Each hexagon's satellite offers, by the state of the names Mapbox gives
 * around its middle, as its panel asks for them, and whether they're on
 * their way. An address's come in its lookup.
 */
function useCellSatellites(compared: readonly Compared[], vintage: string) {
  const areas = useQueries({
    queries: compared.map(({ pin, answer }) =>
      cellAreaQuery(
        pin.kind === "cell" ? pin.h3 : "",
        answer?.kind === "cell" ? answer.data.cell.boundary : undefined,
      ),
    ),
  });
  const states = areas.map((area) => area.data?.state ?? null);
  const satellites = useQueries({
    queries: states.map((state) => ({
      ...satelliteQuery(vintage, state ?? ""),
      enabled: vintage !== "" && state !== null,
    })),
  });
  return compared.map(({ pin }, i) => {
    const offers: SatelliteAnswer | undefined =
      states[i] === null ? undefined : satellites[i]?.data;
    const asking = areas[i]?.isLoading || satellites[i]?.isLoading;
    return {
      offers,
      loading: pin.kind === "cell" && offers === undefined && Boolean(asking),
    };
  });
}

/** The places compared, in rows, ordered as `byPrice` says. */
export function useCompareTable(
  compared: readonly Compared[],
  vintage: string,
  filter: Filter,
  byPrice: boolean,
): CompareTable {
  const satellites = useCellSatellites(compared, vintage);
  const prices = usePrices();
  const [limit] = useMaxPrice();
  const entries = compared.map(({ answer }, i) =>
    answer ? placeEntries(answer, satellites[i]?.offers) : null,
  );
  const part = (pick: (place: PlaceEntries) => Entry[] | null) =>
    mergeRows(
      entries.map((place) => {
        const list = place ? pick(place) : null;
        return (
          list?.map((entry) => judge(entry, filter, prices, limit)) ?? null
        );
      }),
      byPrice,
    );
  const ground = part((place) => place.ground);
  const nearby = part((place) => place.nearby);
  const satellite = part((place) => place.satellite);
  const satelliteLoading = satellites.map((one) => one.loading);
  const waiting = satelliteLoading.some(Boolean) ? 1 : 0;
  return {
    ground,
    nearby,
    satellite,
    satelliteLoading,
    rank: rankOf([ground, nearby, satellite]),
    limit,
    count: rowsOf(ground) + rowsOf(nearby) + rowsOf(satellite) + waiting,
    bars: hasBars(ground),
  };
}
