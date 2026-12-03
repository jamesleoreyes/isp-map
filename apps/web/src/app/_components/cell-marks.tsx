"use client";

import { Layer, Source } from "react-map-gl/mapbox";
import { FLASH_MARK, HOVER_MARK, NO_CELL } from "../_lib/cell-marks";
import type { MapColors } from "../_lib/map-colors";
import type { BeforeIds } from "./coverage-layers";

// The outline under the pointer grows a little with the hexagons.
const HOVER_WIDTH = [
  "interpolate",
  ["linear"],
  ["zoom"],
  8,
  2,
  10,
  2.2,
  12,
  2.5,
];

// How lit the hexagon the camera has landed on is, from 0 to 1, for a
// moment (use-arrival-flash.ts).
const FLASH = ["number", ["feature-state", "flash"], 0];

/**
 * Where the copies of the cells go: under the marks, which sit where the
 * cells' fill and outlines would, so a copy added later never draws over
 * either mark. The marks come first (coverage-map.tsx) for this.
 */
export const UNDER_MARKS: BeforeIds = {
  fill: FLASH_MARK.fill,
  line: FLASH_MARK.line,
};

/**
 * The hexagon the camera has just landed on, washed and outlined as
 * brightly as its flash, and the one under the pointer, outlined in the
 * map's ink. Each source holds that one hexagon, or nothing
 * (cell-marks.ts), and is filled as the pointer and the camera go.
 */
export function CellMarks({
  colors,
  beforeIds,
}: {
  colors: MapColors;
  beforeIds: BeforeIds;
}) {
  return (
    <>
      <Source id={FLASH_MARK.source} type="geojson" data={NO_CELL}>
        <Layer
          id={FLASH_MARK.fill}
          type="fill"
          beforeId={beforeIds.fill}
          paint={{
            "fill-color": colors.flash,
            "fill-opacity": FLASH as never,
          }}
        />
        <Layer
          id={FLASH_MARK.line}
          type="line"
          beforeId={beforeIds.line}
          paint={{
            "line-color": colors.hover,
            "line-width": ["*", FLASH, 3] as never,
            "line-opacity": FLASH as never,
          }}
        />
      </Source>
      <Source id={HOVER_MARK.source} type="geojson" data={NO_CELL}>
        <Layer
          id={HOVER_MARK.line}
          type="line"
          beforeId={beforeIds.line}
          paint={{
            "line-color": colors.hover,
            "line-width": HOVER_WIDTH as never,
          }}
        />
      </Source>
    </>
  );
}
