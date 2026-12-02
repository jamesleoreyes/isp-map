"use client";

import type { ComponentProps, RefObject } from "react";
import type { MapRef } from "react-map-gl/mapbox";
import { type Aim, useCellAim } from "../_lib/use-cell-aim";

// Four ticks around a gap, so the hexagon's own color shows at the spot.
const TICKS = "M12 2v6M12 16v6M2 12h6M16 12h6";

// It comes in quickly as the map starts to move and goes slowly once it
// has stopped, shrinking a little as it goes, where motion is welcome.
const FADE =
  "pointer-events-none absolute size-6 -translate-x-1/2 -translate-y-1/2 transition-[opacity,scale] duration-300 ease-out starting:opacity-0 data-[shown=false]:opacity-0 data-[shown=true]:duration-150 motion-safe:starting:scale-75 motion-safe:data-[shown=false]:scale-75";

/**
 * On a touch screen, the map aims with the middle of what the cards leave
 * in view (use-cell-aim.ts). A crosshair marks the spot while the map
 * moves, in the outline's color over a halo, so it reads on any hexagon,
 * and fades a second after it stops, leaving the hexagon outlined.
 */
export function CellAim({
  mapRef,
  ...aim
}: { mapRef: RefObject<MapRef | null> } & Aim) {
  const { spot, moving } = useCellAim(mapRef, aim);
  if (!spot) return null;
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      data-shown={moving}
      className={FADE}
      style={{ left: spot.x, top: spot.y }}
    >
      <Ticks strokeWidth={4} className="stroke-(--map-halo)" />
      <Ticks strokeWidth={2} className="stroke-(--map-hover)" />
    </svg>
  );
}

function Ticks(props: ComponentProps<"path">) {
  return <path d={TICKS} fill="none" strokeLinecap="round" {...props} />;
}
