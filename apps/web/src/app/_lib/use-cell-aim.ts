"use client";

import { type RefObject, useEffect, useState } from "react";
import type { MapRef } from "react-map-gl/mapbox";
import { aimSpot, LINGER_MS, type Spot, sameSpot, withLegend } from "./aim";
import { panelCover } from "./camera";
import { HOME_ZOOM } from "./homes";
import { cellOf, type HoveredCell } from "./use-cell-hover";

type MapInstance = ReturnType<MapRef["getMap"]>;

/**
 * What the cards leave of the map, as the camera keeps clear of them:
 * whether the screen is wide, and whether a panel is open. The filters'
 * drawer is modal, and the map under it can't be moved, so it isn't one.
 */
export type Room = { wide: boolean; panelOpen: boolean };

/** Where the legend's card starts, in pixels down the map, once it's drawn (map-app.tsx). */
function legendTop(map: MapRef): number | null {
  const container = map.getContainer();
  const card = container.ownerDocument?.querySelector<HTMLElement>(
    "[data-slot=legend-card]",
  );
  const rect = card?.getBoundingClientRect();
  // A card that isn't drawn covers nothing.
  if (!rect?.height) return null;
  return rect.top - container.getBoundingClientRect().top;
}

/**
 * Where the map aims now: the middle of what the cards leave in view, as
 * the camera keeps clear of them, and on a narrow screen of the legend
 * across the foot too, which a panel's sheet comes up over. At street zoom
 * a tap picks a house number, so it aims at nothing.
 */
function spotOf(map: MapRef, { wide, panelOpen }: Room): Spot | null {
  if (map.getZoom() >= HOME_ZOOM) return null;
  const { clientWidth: width, clientHeight: height } = map.getContainer();
  const cover = panelCover(map, wide, panelOpen);
  const top = wide ? null : legendTop(map);
  return aimSpot(
    width,
    height,
    top === null ? cover : withLegend(cover, top, height),
  );
}

/** The hexagon drawn at a spot, in the copy of the cells on show. */
function cellAt(
  map: MapInstance,
  fill: string,
  spot: Spot | null,
): HoveredCell | null {
  if (!spot) return null;
  const [feature] = map.queryRenderedFeatures([spot.x, spot.y], {
    layers: [fill],
  });
  return cellOf(feature);
}

/** Whether the map is moving, or stopped less than LINGER_MS ago: while the crosshair shows. */
function useMoving(mapRef: RefObject<MapRef | null>): boolean {
  const [moving, setMoving] = useState(false);
  useEffect(() => {
    const map = mapRef.current?.getMap();
    if (!map) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const start = () => {
      clearTimeout(timer);
      setMoving(true);
    };
    const stop = () => {
      clearTimeout(timer);
      timer = setTimeout(() => setMoving(false), LINGER_MS);
    };
    map.on("movestart", start);
    map.on("moveend", stop);
    return () => {
      clearTimeout(timer);
      map.off("movestart", start);
      map.off("moveend", stop);
    };
  }, [mapRef]);
  return moving;
}

export type Aim = {
  /** The cells' fill and source in the copy on show. */
  front: { fill: string; source: string };
  room: Room;
  /** Outlines the hexagon aimed at and names it in the legend, or lets go (use-cell-hover.ts). */
  aimAt: (cell: HoveredCell | null) => void;
};

/**
 * On a touch screen, the hexagon at the middle of what the cards leave in
 * view, outlined and named in the legend. It's read again on each frame
 * the map moves, as it settles, and as new tiles come in, so it names the
 * hexagons as they're drawn; and again as the cards change what they
 * cover, or the copies of the cells trade places. Once it stops aiming,
 * the hexagon is let go. Gives where it aims, for the crosshair, and
 * whether the crosshair shows.
 */
export function useCellAim(
  mapRef: RefObject<MapRef | null>,
  { front, room, aimAt }: Aim,
) {
  const [spot, setSpot] = useState<Spot | null>(null);
  const moving = useMoving(mapRef);
  const { fill, source } = front;
  const { wide, panelOpen } = room;
  useEffect(() => {
    const ref = mapRef.current;
    const map = ref?.getMap();
    if (!ref || !map) return;
    let frame = 0;
    const aim = () => {
      frame = 0;
      // While a change of scheme swaps the style, the cells aren't there.
      if (!map.getLayer(fill)) return;
      const next = spotOf(ref, { wide, panelOpen });
      setSpot((current) => (sameSpot(current, next) ? current : next));
      aimAt(cellAt(map, fill, next));
    };
    // At most once a frame, however many moves and tiles come in it.
    const soon = () => {
      frame ||= requestAnimationFrame(aim);
    };
    const onTile = (event: { sourceId?: string; tile?: unknown }) => {
      if (event.sourceId === source && event.tile) soon();
    };
    map.on("move", soon);
    map.on("idle", soon);
    map.on("sourcedata", onTile);
    soon();
    return () => {
      cancelAnimationFrame(frame);
      map.off("move", soon);
      map.off("idle", soon);
      map.off("sourcedata", onTile);
    };
  }, [mapRef, fill, source, wide, panelOpen, aimAt]);
  useEffect(() => () => aimAt(null), [aimAt]);
  return { spot, moving };
}
