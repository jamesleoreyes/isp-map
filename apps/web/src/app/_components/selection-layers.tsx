"use client";

import { Layer, Marker, Source } from "react-map-gl/mapbox";

/**
 * The outline of the hexagon a panel is about. It comes with the panel's
 * answer, so it stays as filters change and the zoom moves on to finer
 * cells.
 */
export function SelectedCell({
  boundary,
  color,
  beforeId,
}: {
  boundary: [number, number][];
  color: string;
  beforeId: string | undefined;
}) {
  return (
    <Source
      id="selected-cell"
      type="geojson"
      data={{
        type: "Feature",
        geometry: { type: "Polygon", coordinates: [boundary] },
        properties: {},
      }}
    >
      <Layer
        id="selected-cell-line"
        type="line"
        beforeId={beforeId}
        paint={{ "line-color": color, "line-width": 3 }}
      />
    </Source>
  );
}

/** Where the address someone picked is. */
export function PlaceMarker({ lng, lat }: { lng: number; lat: number }) {
  return (
    <Marker longitude={lng} latitude={lat} anchor="center">
      <span
        aria-hidden="true"
        className="block size-4 rounded-full border-2 border-background bg-foreground shadow-md"
      />
    </Marker>
  );
}
