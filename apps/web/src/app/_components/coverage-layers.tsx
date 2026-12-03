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

// Every cell is outlined from a town's zoom, faintly, the same for all of
// them, so the outline needs no paint of its own per cell. The one under
// the pointer is outlined over them (cell-marks.tsx).
const OUTLINE_FROM = 10;
const OUTLINE_WIDTH = [
  "interpolate",
  ["linear"],
  ["zoom"],
  OUTLINE_FROM,
  0,
  12,
  0.5,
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
 * One copy of the coverage cells: filled by share, and outlined from a
 * town's zoom, where Mapbox draws no outline at all. The fill isn't smoothed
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
          minzoom={OUTLINE_FROM}
          layout={layout}
          paint={{
            "line-color": colors.outline,
            "line-width": OUTLINE_WIDTH as never,
            "line-opacity": shown ? 1 : 0,
            "line-opacity-transition": AT_ONCE,
          }}
        />
      </Source>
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
