"use client";

import { Layer, Source } from "react-map-gl/mapbox";
import {
  CELLS_LAYER,
  COPIES,
  type Copy,
  type CopyState,
  type CoverageBuffer,
  copyIds,
  copyState,
} from "../_lib/coverage-buffer";
import { type Coloring, fillColor, type MapColors } from "../_lib/map-colors";

const IS_HOVERED = ["boolean", ["feature-state", "hover"], false];
// A copy goes on show only once its tiles are in, so it appears at once
// rather than fading in over the one it replaces.
const AT_ONCE = { duration: 0, delay: 0 };

/**
 * One copy of the coverage cells: filled by share, outlined at street
 * zooms, and outlined strongly under the pointer. A copy loading out of
 * sight is drawn fully transparent, which still has Mapbox load its tiles;
 * an idle one is hidden, which stops it loading any.
 */
function CoverageCopy({
  copy,
  tiles,
  state,
  colors,
  coloring,
  beforeId,
}: {
  copy: Copy;
  tiles: string;
  state: CopyState;
  colors: MapColors;
  coloring: Coloring;
  beforeId: string | undefined;
}) {
  const ids = copyIds(copy);
  const shown = state === "front";
  return (
    <Source
      id={ids.source}
      type="vector"
      tiles={[tiles]}
      minzoom={3}
      maxzoom={12}
      promoteId={{ [CELLS_LAYER]: "h3" }}
    >
      <Layer
        id={ids.fill}
        type="fill"
        source-layer={CELLS_LAYER}
        beforeId={beforeId}
        layout={{ visibility: state === "idle" ? "none" : "visible" }}
        paint={{
          "fill-color": fillColor(colors, coloring) as never,
          "fill-opacity": shown
            ? ["interpolate", ["linear"], ["zoom"], 4, 0.85, 12, 0.6]
            : 0,
          "fill-opacity-transition": AT_ONCE,
        }}
      />
      <Layer
        id={ids.outline}
        type="line"
        source-layer={CELLS_LAYER}
        beforeId={beforeId}
        layout={{ visibility: shown ? "visible" : "none" }}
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

/** Both copies of the coverage cells: the one on show, and the one out of sight. */
export function CoverageLayers({
  buffer,
  colors,
  coloring,
  beforeId,
}: {
  buffer: CoverageBuffer;
  colors: MapColors;
  coloring: Coloring;
  beforeId: string | undefined;
}) {
  return COPIES.map((copy) => {
    const tiles = buffer.tiles[copy];
    return tiles ? (
      <CoverageCopy
        key={copy}
        copy={copy}
        tiles={tiles}
        state={copyState(buffer, copy)}
        colors={colors}
        coloring={coloring}
        beforeId={beforeId}
      />
    ) : null;
  });
}
