import { type Filter, filterQuery } from "@isp-map/core";
import {
  type AreaIspsAnswer,
  areaIspsAnswer,
  type CellAnswer,
  cellAnswer,
  type IspsAnswer,
  ispsAnswer,
  type LookupAnswer,
  type LookupBody,
  lookupAnswer,
  type MetaAnswer,
  metaAnswer,
  type PricesAnswer,
  pricesAnswer,
  type SatelliteAnswer,
  satelliteAnswer,
} from "@isp-map/validation";
import {
  keepPreviousData,
  type QueryClient,
  queryOptions,
} from "@tanstack/react-query";
import { z } from "zod/mini";
import { ApiFailure, mayRecover } from "./api-failure.ts";
import { API_URL, META_PATH } from "./settings.ts";
import type { View } from "./view";

/** Reads an answer through its schema, so a newer or older API can't break the page. */
async function read<S extends z.core.$ZodType>(
  path: string,
  schema: S,
  init?: RequestInit,
): Promise<z.output<S>> {
  const res = await fetch(`${API_URL}${path}`, init);
  if (!res.ok) throw new ApiFailure(res.status, path);
  return z.parse(schema, await res.json());
}

/**
 * The live release. The map can't draw without it, so while the API is
 * out of reach, the network failing or the API down or busy, it's asked
 * for again and again, waiting twice as long each time up to half a
 * minute, and the map comes back by itself. A failure that waiting won't
 * fix, such as a wrong address for the API, stops at once.
 */
export const metaQuery = queryOptions<MetaAnswer>({
  queryKey: ["meta"],
  queryFn: () => read(META_PATH, metaAnswer),
  retry: (_count, error) => mayRecover(error),
  retryDelay: (attempt) => Math.min(30_000, 1000 * 2 ** attempt),
});

/**
 * Every provider's labeled prices, which belong to no vintage. They change
 * with the API's deploys, so the browser asks again on each page load
 * rather than trusting a copy it kept.
 */
export const pricesQuery = queryOptions<PricesAnswer>({
  queryKey: ["prices"],
  queryFn: () => read("/v1/prices", pricesAnswer, { cache: "no-cache" }),
});

export const ispsQuery = (vintage: string) =>
  queryOptions<IspsAnswer>({
    queryKey: ["isps", vintage],
    queryFn: () => read(`/v1/${vintage}/isps`, ispsAnswer),
  });

/** The ground ISPs with homes in a view of the map, for the picker's "In this area". */
export const areaIspsQuery = (vintage: string, view: View | null) => {
  const bbox = view
    ? [view.west, view.south, view.east, view.north].join(",")
    : "";
  return queryOptions<AreaIspsAnswer>({
    queryKey: ["area-isps", vintage, bbox, view?.zoom],
    queryFn: ({ signal }) =>
      read(
        `/v1/${vintage}/area/isps?bbox=${bbox}&z=${view?.zoom}`,
        areaIspsAnswer,
        { signal },
      ),
    enabled: vintage !== "" && view !== null,
    placeholderData: keepPreviousData,
  });
};

/** The map's tile address for a release and a filter, with Mapbox's {z}/{x}/{y} left in. */
export function tileUrl(vintage: string, filter: Filter): string {
  return `${API_URL}/v1/${vintage}/tiles/{z}/{x}/{y}.mvt?${filterQuery(filter)}`;
}

/** A cell of the map, for its panel. */
export const cellQuery = (vintage: string, h3: string, filter: Filter) =>
  queryOptions<CellAnswer>({
    queryKey: ["cell", vintage, h3, filterQuery(filter)],
    queryFn: () =>
      read(`/v1/${vintage}/cells/${h3}?${filterQuery(filter)}`, cellAnswer),
  });

/**
 * A cell's newest answer in memory, for whatever filter it was asked for:
 * its geometry still locates the comparison pin while a new filter loads.
 */
export function lastCellAnswer(
  client: QueryClient,
  vintage: string,
  h3: string,
): CellAnswer | undefined {
  let last: CellAnswer | undefined;
  let at = Number.NEGATIVE_INFINITY;
  const cached = client.getQueryCache().findAll({
    queryKey: ["cell", vintage, h3],
  });
  for (const { state } of cached) {
    if (state.data !== undefined && state.dataUpdatedAt > at) {
      last = state.data as CellAnswer;
      at = state.dataUpdatedAt;
    }
  }
  return last;
}

/** What each satellite provider reports across a state, for a hexagon's panel. */
export const satelliteQuery = (vintage: string, state: string) =>
  queryOptions<SatelliteAnswer>({
    queryKey: ["satellite", vintage, state],
    queryFn: () => read(`/v1/${vintage}/satellite/${state}`, satelliteAnswer),
  });

/**
 * What each provider reports at a point. The point goes in a POST's body,
 * so it never lands in an address; the place's name never leaves the page.
 */
export const lookupQuery = (vintage: string, point: LookupBody) =>
  queryOptions<LookupAnswer>({
    queryKey: ["lookup", vintage, point.lat, point.lng],
    queryFn: () =>
      read(`/v1/${vintage}/lookup`, lookupAnswer, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(point),
      }),
    retry: (count, error) =>
      count < 1 && !(error instanceof ApiFailure && error.status === 429),
  });
