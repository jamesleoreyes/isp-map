"use client";

import { useEffect, useState } from "react";
import { Layer, Marker, Source } from "react-map-gl/mapbox";
import type { Home } from "../_lib/homes";

// The outline settles in over 200ms, from faint and thin, as the panel
// comes in beside it.
const SETTLE = { duration: 200, delay: 0 };

/** Whether a mark just added has had its first frame, so it can ease in from there. */
function useSettled(): boolean {
  const [settled, setSettled] = useState(false);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setSettled(true);
      return;
    }
    const frame = requestAnimationFrame(() => setSettled(true));
    return () => cancelAnimationFrame(frame);
  }, []);
  return settled;
}

/**
 * The outline of the hexagon a panel is about. It comes with the panel's
 * answer, so it stays as filters change and the zoom moves on to finer
 * cells, and settles in for each hexagon picked (coverage-map.tsx keys it
 * by its outline).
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
  const settled = useSettled();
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
        paint={{
          "line-color": color,
          "line-width": settled ? 3 : 1.5,
          "line-opacity": settled ? 1 : 0,
          "line-width-transition": SETTLE,
          "line-opacity-transition": SETTLE,
        }}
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

// A mark lands: in from half its size, over 200ms, with the site's ease-out.
const LAND =
  "transition-[scale,opacity] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] starting:opacity-0 motion-safe:starting:scale-50";

/**
 * Where the visitor is, once they've asked the map to find them: the
 * accent's dot in a white ring, which reads on any of the cells' blues,
 * inside a faint halo. It lands with one ring going out from it, then
 * stays still, so it never pulls at the eye. Each new find lands anew
 * (coverage-map.tsx keys it by the point).
 */
export function YouMarker({ lng, lat }: { lng: number; lat: number }) {
  return (
    <Marker longitude={lng} latitude={lat} anchor="center">
      <span
        aria-hidden="true"
        className={`relative grid size-8 place-items-center rounded-full bg-info/16 ring-1 ring-info/32 ${LAND}`}
      >
        <span className="absolute inset-0 rounded-full ring-2 ring-info/50 motion-safe:animate-[you-ring_900ms_cubic-bezier(0.23,1,0.32,1)_both] motion-reduce:hidden" />
        <span className="size-3.5 rounded-full border-2 border-white bg-info shadow-[0_1px_3px_rgb(0_0_0/0.4)]" />
      </span>
    </Marker>
  );
}

/** Where the address someone picked is, landing as it's marked. */
export function PlaceMarker({ lng, lat }: { lng: number; lat: number }) {
  return (
    <Marker longitude={lng} latitude={lat} anchor="center">
      <span
        aria-hidden="true"
        className={`block size-4 rounded-full border-2 border-background bg-foreground shadow-md ${LAND}`}
      />
    </Marker>
  );
}
