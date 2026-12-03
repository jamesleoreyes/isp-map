"use client";

import { cn } from "@isp-map/ui/lib/utils";
import { useEffect } from "react";
import { Layer, Marker, Source, useMap } from "react-map-gl/mapbox";
import type { MapColors } from "../_lib/map-colors";
import type { Compared } from "../_lib/use-compared";
import { LETTER_CHIP } from "./letter";

const SOURCE = "compared-cells";

// Whether a hexagon is the place being looked at, and whether another is,
// kept as its feature-state: lighting a place up repaints its lines, where
// a property would have the source take every hexagon again.
const LIT = ["boolean", ["feature-state", "lit"], false];
const DIM = ["boolean", ["feature-state", "dim"], false];
const OPACITY = ["case", DIM, 0.5, 1];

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
          className={cn(
            LETTER_CHIP,
            "size-6 text-xs shadow-md ring-2 ring-background transition-[scale,opacity] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] starting:opacity-0 data-[lit=true]:scale-125 data-[lit=true]:shadow-lg motion-safe:starting:scale-50",
          )}
        >
          {mark.letter}
        </span>
      </Marker>
    ) : null,
  );
}

/** Lights the place being looked at on the map, and dims the others, as each hexagon's feature-state. */
function useLit(marks: readonly Compared[], lit: string | null) {
  const { current } = useMap();
  useEffect(() => {
    const map = current?.getMap();
    if (!map?.getSource(SOURCE)) return;
    for (const { pin } of marks) {
      map.setFeatureState(
        { source: SOURCE, id: pin.key },
        { lit: pin.key === lit, dim: lit !== null && pin.key !== lit },
      );
    }
  }, [current, marks, lit]);
}

/**
 * Where the places compared are, lettered as the panel's are: each
 * hexagon outlined in two tones, the map's ink over its paper, one of
 * which reads on every color the cells take, and a badge with its letter
 * at its middle, or at an address. A badge lands as its place joins. The
 * place being looked at, whose tab is open or whose column the pointer is
 * over, is lit: its outline is drawn wider and its badge a size larger,
 * and the others' outlines fade.
 */
export function CompareMarks({
  marks,
  lit,
  colors,
  beforeId,
}: {
  marks: readonly Compared[];
  /** The key of the place lit, if one is. */
  lit: string | null;
  colors: Pick<MapColors, "outline" | "hover">;
  beforeId: string | undefined;
}) {
  useLit(marks, lit);
  const outlines = marks.flatMap((mark) =>
    mark.boundary
      ? [
          {
            type: "Feature" as const,
            geometry: {
              type: "Polygon" as const,
              coordinates: [mark.boundary],
            },
            properties: { key: mark.pin.key },
          },
        ]
      : [],
  );
  return (
    <>
      <Source
        id={SOURCE}
        type="geojson"
        promoteId="key"
        data={{ type: "FeatureCollection", features: outlines }}
      >
        <Layer
          id="compared-cells-casing"
          type="line"
          beforeId={beforeId}
          layout={{ "line-join": "round" }}
          paint={{
            "line-color": colors.outline,
            "line-width": ["case", LIT, 6, 4] as never,
            "line-opacity": OPACITY as never,
          }}
        />
        <Layer
          id="compared-cells-core"
          type="line"
          beforeId={beforeId}
          layout={{ "line-join": "round" }}
          paint={{
            "line-color": colors.hover,
            "line-width": ["case", LIT, 3, 1.5] as never,
            "line-opacity": OPACITY as never,
          }}
        />
      </Source>
      <Badges marks={marks} lit={lit} />
    </>
  );
}
