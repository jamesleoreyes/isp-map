"use client";

import type { CellAnswer, SatelliteAnswer } from "@isp-map/validation";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { satelliteQuery } from "./api";
import { placeAt } from "./geocode";

/** A cell's middle, from its outline's corners, which GeoJSON closes by repeating the first. */
function middleOf(
  boundary: readonly [number, number][],
): { lng: number; lat: number } | null {
  const corners = boundary.slice(0, -1);
  if (corners.length === 0) return null;
  const lng = corners.reduce((sum, [x]) => sum + x, 0) / corners.length;
  const lat = corners.reduce((sum, [, y]) => sum + y, 0) / corners.length;
  return { lng, lat };
}

/**
 * The satellite offers of a hexagon's state, and whether they're still on
 * their way. Satellite is reported by state, and the hexagon's comes from
 * what Mapbox's geocoder places at its middle: a postcode, which knows its
 * state. Cells a kilometer or so apart share the question, so a click
 * nearby asks nothing new, and while another hexagon's state is asked for
 * the last offers stay, which most often are the same state's anyway. A
 * place with no state has none.
 */
export function useCellSatellite(
  vintage: string,
  cell: CellAnswer["cell"] | undefined,
): { offers: SatelliteAnswer | undefined; loading: boolean } {
  const middle = cell ? middleOf(cell.boundary) : null;
  const near = middle
    ? [middle.lng.toFixed(2), middle.lat.toFixed(2)]
    : ["", ""];
  const place = useQuery({
    queryKey: ["state-at", ...near],
    queryFn: ({ signal }) =>
      middle ? placeAt(middle, "postcode", signal) : null,
    enabled: middle !== null,
    staleTime: 60_000,
    gcTime: 60_000,
    placeholderData: keepPreviousData,
  });
  const state = place.data?.state ?? null;
  const satellite = useQuery({
    ...satelliteQuery(vintage, state ?? ""),
    enabled: state !== null,
    placeholderData: keepPreviousData,
  });
  const offers = state === null ? undefined : satellite.data;
  const loading =
    offers === undefined && (place.isLoading || satellite.isLoading);
  return { offers, loading };
}
