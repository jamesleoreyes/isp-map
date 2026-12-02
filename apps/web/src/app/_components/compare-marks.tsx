"use client";

import { Layer, Marker, Source } from "react-map-gl/mapbox";
import type { Compared } from "../_lib/use-compared";

const IS_LIT = ["==", ["get", "lit"], true] as const;
const NOT_LIT = ["!=", ["get", "lit"], true] as const;

/** Each place's letter, at a hexagon's middle or at an address; the lit one's a size larger, over the rest. */
function Badges({
  marks,
  lit,
}: {
  marks: readonly Compared[];
  lit: string | null;
}) {
  return marks.map((mark) =>
    mark.point ? (
      <Marker
        key={mark.pin.key}
        longitude={mark.point.lng}
        latitude={mark.point.lat}
        anchor="center"
        style={{ zIndex: mark.pin.key === lit ? 1 : 0 }}
      >
        <span
          aria-hidden="true"
          data-lit={mark.pin.key === lit}
          className="grid size-6 place-items-center rounded-full bg-foreground font-semibold text-background text-xs shadow-md ring-2 ring-background transition-[scale,opacity] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] starting:opacity-0 data-[lit=true]:scale-125 data-[lit=true]:shadow-lg motion-safe:starting:scale-50"
        >
          {mark.letter}
        </span>
      </Marker>
    ) : null,
  );
}

/**
 * Where the places compared are, lettered as the panel's are: each hexagon
 * outlined in dashes, and a badge with its letter at its middle, or at an
 * address. A badge lands as its place joins. The place being looked at,
 * whose tab is open or whose panel the pointer is over, is lit: its
 * hexagon shaded and outlined whole, its badge a size larger.
 */
export function CompareMarks({
  marks,
  lit,
  color,
  beforeId,
}: {
  marks: readonly Compared[];
  /** The key of the place lit, if one is. */
  lit: string | null;
  color: string;
  beforeId: string | undefined;
}) {
  const outlines = marks.flatMap((mark) =>
    mark.boundary
      ? [
          {
            type: "Feature" as const,
            geometry: {
              type: "Polygon" as const,
              coordinates: [mark.boundary],
            },
            properties: { lit: mark.pin.key === lit },
          },
        ]
      : [],
  );
  return (
    <>
      <Source
        id="compared-cells"
        type="geojson"
        data={{ type: "FeatureCollection", features: outlines }}
      >
        <Layer
          id="compared-cells-shade"
          type="fill"
          beforeId={beforeId}
          filter={IS_LIT as never}
          paint={{ "fill-color": color, "fill-opacity": 0.3 }}
        />
        <Layer
          id="compared-cells-line"
          type="line"
          beforeId={beforeId}
          filter={NOT_LIT as never}
          paint={{
            "line-color": color,
            "line-width": 2,
            "line-dasharray": [2, 1.5],
          }}
        />
        <Layer
          id="compared-cells-lit"
          type="line"
          beforeId={beforeId}
          filter={IS_LIT as never}
          paint={{ "line-color": color, "line-width": 3 }}
        />
      </Source>
      <Badges marks={marks} lit={lit} />
    </>
  );
}
