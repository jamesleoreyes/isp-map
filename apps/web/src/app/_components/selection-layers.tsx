"use client";

import { Layer, Marker, Source } from "react-map-gl/mapbox";
import type { Home } from "../_lib/homes";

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

/**
 * The house number under the pointer at street zoom, raised in a ringed
 * badge over the rest, so it's plain which home a click would pick.
 */
export function HoveredHome({
  home,
  color,
}: {
  home: Home | null;
  color: string;
}) {
  return (
    <Source
      id="hovered-home"
      type="geojson"
      data={{
        type: "FeatureCollection",
        features: home
          ? [
              {
                type: "Feature",
                geometry: { type: "Point", coordinates: [home.lng, home.lat] },
                properties: { number: home.number },
              },
            ]
          : [],
      }}
    >
      <Layer
        id="hovered-home"
        type="symbol"
        layout={{
          "text-field": ["get", "number"],
          "text-font": ["DIN Pro Bold", "Arial Unicode MS Bold"],
          "text-size": 12,
          "icon-image": "isp-badge-home",
          "icon-text-fit": "both",
          "icon-text-fit-padding": [2, 5, 2, 5],
          "text-allow-overlap": true,
          "icon-allow-overlap": true,
          "text-ignore-placement": true,
          "icon-ignore-placement": true,
        }}
        paint={{ "text-color": color }}
      />
    </Source>
  );
}

/**
 * Where the visitor is, once they've asked the map to find them: the
 * accent's dot in a white ring, which reads on any of the cells' blues,
 * inside a faint halo. It stays still, so it never pulls at the eye.
 */
export function YouMarker({ lng, lat }: { lng: number; lat: number }) {
  return (
    <Marker longitude={lng} latitude={lat} anchor="center">
      <span
        aria-hidden="true"
        className="grid size-8 place-items-center rounded-full bg-info/16 ring-1 ring-info/32"
      >
        <span className="size-3.5 rounded-full border-2 border-white bg-info shadow-[0_1px_3px_rgb(0_0_0/0.4)]" />
      </span>
    </Marker>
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
