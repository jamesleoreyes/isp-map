"use client";

import type { CellAnswer } from "@isp-map/validation";
import { useQuery } from "@tanstack/react-query";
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
 * The satellite offers of a hexagon's state. Satellite is reported by
 * state, and the hexagon's comes from what Mapbox's geocoder places at its
 * middle: a postcode, which knows its state. Cells a kilometer or so apart
 * share the question, so a click nearby asks nothing new.
 */
export function useCellSatellite(
  vintage: string,
  cell: CellAnswer["cell"] | undefined,
) {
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
  });
  const state = place.data?.state ?? null;
  return useQuery({
    ...satelliteQuery(vintage, state ?? ""),
    enabled: state !== null,
  });
}
