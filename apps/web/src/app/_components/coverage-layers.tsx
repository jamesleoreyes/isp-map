"use client";

import { Layer, Source } from "react-map-gl/mapbox";
import { FILL_OPACITY } from "../_lib/blend";
import { ZOOM_LIMITS } from "../_lib/camera";
import {
  CELLS_LAYER,
  COPIES,
  type Copy,
  type CopyState,
  type CoverageBuffer,
  copyIds,
  copyState,
  type Look,
} from "../_lib/coverage-buffer";
import { type Focus, outsideOf } from "../_lib/focus";
import { fillColor, type MapColors } from "../_lib/map-colors";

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

const AT_ONCE = { duration: 0, delay: 0 };

/**
 * How opaque a copy's cells are as its state says. Through a fade the two
 * start here, the one leaving as it was and the one entering unseen, and
 * cross-fade.ts moves both, frame by frame.
 */
function fillOpacity(state: CopyState): unknown {
  return state === "front" || state === "leaving" ? FILL_OPACITY : 0;
}

// How lit a cell is, from 0 to 1: nothing but the one the camera has just
// landed on, for a moment (use-arrival-flash.ts).
const FLASH = ["number", ["feature-state", "flash"], 0];

/**
 * A copy's light for the cell an address is in: a wash over the cell and a
 * strong outline, both as bright as the cell's flash. Each layer covers
 * every cell, and draws nothing until one has a flash.
 */
function FlashLayers({
  ids,
  layout,
  colors,
  beforeIds,
}: {
  ids: ReturnType<typeof copyIds>;
  layout: { visibility: "visible" | "none" };
  colors: MapColors;
  beforeIds: BeforeIds;
}) {
  return (
    <>
      <Layer
        id={ids.flash}
        type="fill"
        source={ids.source}
        source-layer={CELLS_LAYER}
        beforeId={beforeIds.fill}
        layout={layout}
        paint={{
          "fill-color": colors.flash,
          "fill-opacity": FLASH as never,
        }}
      />
      <Layer
        id={ids.flashOutline}
        type="line"
        source={ids.source}
        source-layer={CELLS_LAYER}
        beforeId={beforeIds.line}
        layout={layout}
        paint={{
          "line-color": colors.hover,
          "line-width": ["*", FLASH, 3] as never,
          "line-opacity": FLASH as never,
        }}
      />
    </>
  );
}

/** The layers the cells go under, and their outlines: see coverage-map.tsx. */
export type BeforeIds = { fill?: string; line?: string };

const NONE = ["boolean", false];

/**
 * A wash of the basemap's ground over every cell outside what the legend's
 * pointer is on, so those inside stand out. It's in the copy on show only,
 * and stays in place, hidden, while nothing is picked out.
 */
function FocusWash({
  ids,
  focus,
  colors,
  beforeIds,
}: {
  ids: ReturnType<typeof copyIds>;
  focus: Focus | null;
  colors: MapColors;
  beforeIds: BeforeIds;
}) {
  return (
    <Layer
      id={ids.focus}
      type="fill"
      source={ids.source}
      source-layer={CELLS_LAYER}
      beforeId={beforeIds.fill}
      layout={{ visibility: focus ? "visible" : "none" }}
      filter={(focus ? outsideOf(focus) : NONE) as never}
      paint={{ "fill-color": colors.paper, "fill-opacity": 0.72 }}
    />
  );
}

/**
 * One copy of the coverage cells: filled by share, outlined at street
 * zooms, and outlined strongly under the pointer. The fill isn't smoothed
 * at its edges, so neighbors meet without a pale seam, and nothing marks
 * where one cell ends until the map is close enough to pick one. A copy
 * loading out of sight is drawn fully transparent, which still has Mapbox
 * load its tiles; an idle one is hidden, which stops it loading any.
 * Which copy shows is a matter of opacity alone, which takes effect on the
 * next frame: a layer shown anew is drawn only once Mapbox has parsed its
 * tiles again, and outlines would blink off and back on with each filter.
 */
function CoverageCopy({
  copy,
  look,
  state,
  colors,
  beforeIds,
  focus,
}: {
  copy: Copy;
  look: Look;
  state: CopyState;
  colors: MapColors;
  beforeIds: BeforeIds;
  focus: Focus | null;
}) {
  const ids = copyIds(copy);
  const shown = state === "front" || state === "entering";
  const layout = { visibility: state === "idle" ? "none" : "visible" } as const;
  const flash = { ids, layout, colors, beforeIds };
  return (
    <>
      <Source
        id={ids.source}
        type="vector"
        tiles={[look.tiles]}
        minzoom={ZOOM_LIMITS.min}
        maxzoom={12}
        promoteId={{ [CELLS_LAYER]: "h3" }}
      >
        <Layer
          id={ids.fill}
          type="fill"
          source-layer={CELLS_LAYER}
          beforeId={beforeIds.fill}
          layout={layout}
          paint={{
            "fill-antialias": false,
            "fill-color": fillColor(colors, look.coloring) as never,
            "fill-opacity": fillOpacity(state) as never,
            "fill-opacity-transition": AT_ONCE,
          }}
        />
        <Layer
          id={ids.outline}
          type="line"
          source-layer={CELLS_LAYER}
          beforeId={beforeIds.line}
          layout={layout}
          paint={{
            "line-color": [
              "case",
              IS_HOVERED,
              colors.hover,
              colors.outline,
            ] as never,
            "line-width": OUTLINE_WIDTH as never,
            "line-opacity": shown ? 1 : 0,
            "line-opacity-transition": AT_ONCE,
          }}
        />
      </Source>
      <FlashLayers {...flash} />
      <FocusWash
        ids={ids}
        focus={state === "front" ? focus : null}
        colors={colors}
        beforeIds={beforeIds}
      />
    </>
  );
}

/** Both copies of the coverage cells: the one on show, and the one out of sight, each in its own coloring. */
export function CoverageLayers({
  buffer,
  colors,
  beforeIds,
  focus,
}: {
  buffer: CoverageBuffer;
  colors: MapColors;
  beforeIds: BeforeIds;
  /** What the legend's pointer is on, which the copy on show picks out. */
  focus: Focus | null;
}) {
  return COPIES.map((copy) => {
    const look = buffer.looks[copy];
    return look ? (
      <CoverageCopy
        key={copy}
        copy={copy}
        look={look}
        state={copyState(buffer, copy)}
        colors={colors}
        beforeIds={beforeIds}
        focus={focus}
      />
    ) : null;
  });
}
