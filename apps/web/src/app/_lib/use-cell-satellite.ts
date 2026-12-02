"use client";

import type { CellAnswer, SatelliteAnswer } from "@isp-map/validation";
import {
  keepPreviousData,
  queryOptions,
  useQuery,
} from "@tanstack/react-query";
import { satelliteQuery } from "./api";
import type { AreaNames } from "./area-names";
import { areaAt } from "./geocode";

type Cell = CellAnswer["cell"];

/** A cell's middle, from its outline's corners, which GeoJSON closes by repeating the first. */
export function middleOf(
  boundary: readonly [number, number][],
): { lng: number; lat: number } | null {
  const corners = boundary.slice(0, -1);
  if (corners.length === 0) return null;
  const lng = corners.reduce((sum, [x]) => sum + x, 0) / corners.length;
  const lat = corners.reduce((sum, [, y]) => sum + y, 0) / corners.length;
  return { lng, lat };
}

/**
 * The one question Mapbox's geocoder is asked about a hexagon: the names
 * around its middle, which title its panel and give its state. Each
 * hexagon asks once, as its neighborhood is its own, and what comes back
 * stays in memory, for a minute. Until its outline is known, it asks
 * nothing, but reads what's in memory.
 */
export function cellAreaQuery(
  h3: string,
  boundary: Cell["boundary"] | undefined,
) {
  const middle = boundary ? middleOf(boundary) : null;
  return queryOptions({
    queryKey: ["area-at", h3],
    queryFn: ({ signal }) => (middle ? areaAt(middle, signal) : null),
    enabled: middle !== null,
    staleTime: 60_000,
    gcTime: 60_000,
  });
}

/** The names around a hexagon, once they're its own: null while they're asked for. */
export function useCellNames(cell: Cell | undefined): AreaNames | null {
  const area = useQuery(cellAreaQuery(cell?.h3 ?? "", cell?.boundary));
  return area.data ?? null;
}

/**
 * The satellite offers of a hexagon's state, and whether they're still on
 * their way. Satellite is reported by state, and the hexagon's comes from
 * the names Mapbox's geocoder gives around its middle. While another
 * hexagon's are asked for, the last offers stay, which most often are the
 * same state's anyway. A place with no state has none.
 */
export function useCellSatellite(
  vintage: string,
  cell: Cell | undefined,
): { offers: SatelliteAnswer | undefined; loading: boolean } {
  const area = useQuery({
    ...cellAreaQuery(cell?.h3 ?? "", cell?.boundary),
    placeholderData: keepPreviousData,
  });
  const state = area.data?.state ?? null;
  const satellite = useQuery({
    ...satelliteQuery(vintage, state ?? ""),
    enabled: state !== null,
    placeholderData: keepPreviousData,
  });
  const offers = state === null ? undefined : satellite.data;
  const loading =
    offers === undefined && (area.isLoading || satellite.isLoading);
  return { offers, loading };
}
