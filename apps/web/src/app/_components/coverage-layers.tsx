"use client";

import { Layer, Source } from "react-map-gl/mapbox";
import { fillColor, type MapColors } from "../_lib/map-colors";

export const COVERAGE_SOURCE = "coverage";
/** The layer every tile carries (mvt.ts in the API). */
export const CELLS_LAYER = "cells";
export const FILL_LAYER = "coverage-fill";

const IS_HOVERED = ["boolean", ["feature-state", "hover"], false];

/**
 * The coverage cells: filled by share, outlined at street zooms, and
 * outlined strongly under the pointer. Changing the tiles' address makes
 * Mapbox fetch the new tiles in place.
 */
export function CoverageLayers({
  tiles,
  colors,
  beforeId,
}: {
  tiles: string;
  colors: MapColors;
  beforeId: string | undefined;
}) {
  return (
    <Source
      id={COVERAGE_SOURCE}
      type="vector"
      tiles={[tiles]}
      minzoom={3}
      maxzoom={12}
      promoteId={{ [CELLS_LAYER]: "h3" }}
    >
      <Layer
        id={FILL_LAYER}
        type="fill"
        source-layer={CELLS_LAYER}
        beforeId={beforeId}
        paint={{
          "fill-color": fillColor(colors) as never,
          "fill-opacity": [
            "interpolate",
            ["linear"],
            ["zoom"],
            4,
            0.85,
            12,
            0.6,
          ],
        }}
      />
      <Layer
        id="coverage-outline"
        type="line"
        source-layer={CELLS_LAYER}
        beforeId={beforeId}
        paint={{
          "line-color": [
            "case",
            IS_HOVERED,
            colors.hover,
            colors.outline,
          ] as never,
          // Zoom may only be the input of a top-level interpolate, so the
          // hover test goes inside each stop.
          "line-width": [
            "interpolate",
            ["linear"],
            ["zoom"],
            8,
            ["case", IS_HOVERED, 2, 0],
            12,
            ["case", IS_HOVERED, 2.5, 0.6],
          ] as never,
        }}
      />
    </Source>
  );
}
