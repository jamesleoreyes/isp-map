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

// A cell is outlined from a town's zoom, and strongly under the pointer.
// Zoom may only be the input of a top-level interpolate, so the hover test
// goes inside each stop.
const OUTLINE_WIDTH = [
  "interpolate",
  ["linear"],
  ["zoom"],
  8,
  ["case", IS_HOVERED, 2, 0],
  10,
  ["case", IS_HOVERED, 2.2, 0],
  12,
  ["case", IS_HOVERED, 2.5, 0.5],
];

// A copy goes on show only once its tiles are in, so it appears at once
// rather than fading in over the one it replaces.
const AT_ONCE = { duration: 0, delay: 0 };

/** The layers the cells go under, and their outlines: see coverage-map.tsx. */
export type BeforeIds = { fill?: string; line?: string };

/**
 * One copy of the coverage cells: filled by share, outlined at street
 * zooms, and outlined strongly under the pointer. The fill isn't smoothed
 * at its edges, so neighbors meet without a pale seam, and nothing marks
 * where one cell ends until the map is close enough to pick one. A copy
 * loading out of sight is drawn fully transparent, which still has Mapbox
 * load its tiles; an idle one is hidden, which stops it loading any.
 */
function CoverageCopy({
  copy,
  tiles,
  state,
  colors,
  coloring,
  beforeIds,
}: {
  copy: Copy;
  tiles: string;
  state: CopyState;
  colors: MapColors;
  coloring: Coloring;
  beforeIds: BeforeIds;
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
        beforeId={beforeIds.fill}
        layout={{ visibility: state === "idle" ? "none" : "visible" }}
        paint={{
          "fill-antialias": false,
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
        beforeId={beforeIds.line}
        layout={{ visibility: shown ? "visible" : "none" }}
        paint={{
          "line-color": [
            "case",
            IS_HOVERED,
            colors.hover,
            colors.outline,
          ] as never,
          "line-width": OUTLINE_WIDTH as never,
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
  beforeIds,
}: {
  buffer: CoverageBuffer;
  colors: MapColors;
  coloring: Coloring;
  beforeIds: BeforeIds;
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
        beforeIds={beforeIds}
      />
    ) : null;
  });
}
