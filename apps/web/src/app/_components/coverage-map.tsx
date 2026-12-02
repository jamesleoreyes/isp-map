"use client";

import { type RefObject, useCallback, useEffect, useState } from "react";
import MapGL, {
  type MapProps,
  type MapRef,
  type ViewStateChangeEvent,
} from "react-map-gl/mapbox";
import { firstWaterLayer, restyleBasemap } from "../_lib/basemap";
import { type Bounds, ZOOM_LIMITS } from "../_lib/camera";
import { copyIds } from "../_lib/coverage-buffer";
import type { Focus } from "../_lib/focus";
import type { Home } from "../_lib/homes";
import type { InView } from "../_lib/in-view";
import {
  type Coloring,
  type MapColors,
  readBasemapColors,
  readMapColors,
} from "../_lib/map-colors";
import { mapSettled } from "../_lib/map-idle";
import { MAPBOX_TOKEN } from "../_lib/settings";
import { useArrivalFlash } from "../_lib/use-arrival-flash";
import type { Room } from "../_lib/use-cell-aim";
import type { HoveredCell } from "../_lib/use-cell-hover";
import type { Compared } from "../_lib/use-compared";
import { useCoverageBuffer } from "../_lib/use-coverage-buffer";
import type { ClickHandlers } from "../_lib/use-map-click";
import { useMapPointer } from "../_lib/use-map-pointer";
import { useMatchesInView } from "../_lib/use-matches-in-view";
import { useTheme } from "../_lib/use-theme";
import { CellAim } from "./cell-aim";
import { CompareMarks } from "./compare-marks";
import { type BeforeIds, CoverageLayers } from "./coverage-layers";
import {
  HoveredHome,
  PlaceMarker,
  SelectedCell,
  YouMarker,
} from "./selection-layers";

// The two share their layers' ids, so the cells go under the same water in
// each, and one restyle serves both.
const STYLES = {
  light: "mapbox://styles/mapbox/light-v11",
  dark: "mapbox://styles/mapbox/dark-v11",
};

/** The map's settings that never change, the page it fills among them. */
const SETTINGS = {
  minZoom: ZOOM_LIMITS.min,
  maxZoom: ZOOM_LIMITS.max,
  projection: "mercator",
  // The styles' sprites differ, which Mapbox can't diff, so a change of
  // scheme rebuilds the style anyway; asking for that spares its warning.
  styleDiffing: false,
  // A double click or tap zooms the site's own way, onto the hexagon under
  // it (use-map-click.ts); Mapbox's would only step in around the point.
  doubleClickZoom: false,
  style: { position: "absolute", inset: 0 },
} as const;

/**
 * The map's colors once the style has loaded, read again when the scheme
 * changes them, and the layers the cells and their outlines go under. Each
 * style the scheme brings is restyled for the cells as it loads, before
 * it's drawn.
 */
function useStyleInfo(mapRef: RefObject<MapRef | null>, scheme: string) {
  const [loaded, setLoaded] = useState(false);
  const [colors, setColors] = useState<MapColors | null>(null);
  const [beforeIds, setBeforeIds] = useState<BeforeIds>({});
  const restyle = useCallback(() => {
    const map = mapRef.current?.getMap();
    if (map) restyleBasemap(map, readBasemapColors);
  }, [mapRef]);
  const onLoad = useCallback(() => {
    const map = mapRef.current?.getMap();
    if (!map) return;
    restyle();
    setBeforeIds({
      // Under the water, so water, roads, borders and names draw over them.
      fill: firstWaterLayer(map),
      // Under the first label, so every name stays on top.
      line: map.getStyle()?.layers.find((layer) => layer.type === "symbol")?.id,
    });
    setLoaded(true);
  }, [mapRef, restyle]);
  useEffect(() => {
    if (loaded && scheme) setColors(readMapColors());
  }, [loaded, scheme]);
  return { colors, beforeIds, onLoad, restyle };
}

/**
 * The map's load and its moves' ends, as the page takes them: whether each
 * move was by hand. Mapbox gives a move made by hand or wheel its
 * originalEvent; the site's own camera moves have none.
 */
function useMoves(onLoad: () => void, onMoveEnd?: (byHand: boolean) => void) {
  const onLoaded = useCallback(() => {
    onLoad();
    onMoveEnd?.(false);
  }, [onLoad, onMoveEnd]);
  const onMoved = useCallback(
    (event: ViewStateChangeEvent) =>
      onMoveEnd?.(
        "originalEvent" in event && event.originalEvent !== undefined,
      ),
    [onMoveEnd],
  );
  return { onLoaded, onMoved };
}

type CoverageMapProps = {
  mapRef: RefObject<MapRef | null>;
  tiles: string;
  /** What the cells' colors stand for, and the filter's slowest download. */
  coloring: Coloring;
  onHover: (cell: HoveredCell | null) => void;
  /** A click on a cell, or null for a click anywhere else, and where it landed. */
  onCellClick: (
    h3: string | null,
    at: { lng: number; lat: number },
    bounds: Bounds | null,
  ) => void;
  /** The outline of the cell a panel is open for. */
  selectedCell: [number, number][] | null;
  /** The address a panel is open for. */
  marker: { lng: number; lat: number } | null;
  /** Where the visitor is, once they've asked the map to find them. */
  you: { lng: number; lat: number } | null;
  /**
   * The places compared, which the map letters as the panel does, and the
   * one being looked at, which it picks out.
   */
  compared: { marks: readonly Compared[]; lit: string | null };
  /** Where the map opens. */
  initial: { lat: number; lng: number; zoom: number };
  /** Once the map has loaded, and whenever it stops moving: by hand, or by the site's own camera. */
  onMoveEnd?: (byHand: boolean) => void;
  /** The basemap, Mapbox's light or dark style unless given. */
  mapStyle?: MapProps["mapStyle"];
  /** Whenever the map settles: what's in view, and whether any of it matches the filter. */
  onInView?: (view: InView) => void;
  /** The part of the legend's scale to pick out, dimming every cell outside it. */
  focus: Focus | null;
  /** A click on a house number, at street zoom. */
  onHomeClick: (home: Home) => void;
  /** A double click or tap, which zooms in: see use-map-click.ts. */
  onDoubleClick: ClickHandlers["onDoubleClick"];
  /** What the cards leave of the map, the middle of which a touch screen aims with. */
  room: Room;
};

/** The map: Mapbox's light or dark style, as the system asks, with the coverage cells under its water, roads and names. */
export function CoverageMap({
  mapRef,
  tiles,
  coloring,
  onHover,
  onCellClick,
  selectedCell,
  marker,
  you,
  compared,
  initial,
  onMoveEnd,
  mapStyle,
  onInView,
  focus,
  onHomeClick,
  onDoubleClick,
  room,
}: CoverageMapProps) {
  const { scheme } = useTheme();
  const { colors, beforeIds, onLoad, restyle } = useStyleInfo(mapRef, scheme);
  const buffer = useCoverageBuffer(mapRef, { tiles, coloring });
  const front = copyIds(buffer.front);
  const pointer = useMapPointer(mapRef, colors !== null, front.source, {
    onHover,
    onCellClick,
    onHomeClick,
    onDoubleClick,
  });
  const aim = pointer.aimAt && { mapRef, front, room, aimAt: pointer.aimAt };
  useMatchesInView(mapRef, front.fill, colors !== null, onInView);
  useArrivalFlash(mapRef, colors !== null, marker, front);
  const { onLoaded, onMoved } = useMoves(onLoad, onMoveEnd);
  return (
    <MapGL
      ref={mapRef}
      mapboxAccessToken={MAPBOX_TOKEN}
      initialViewState={{
        longitude: initial.lng,
        latitude: initial.lat,
        zoom: initial.zoom,
      }}
      {...SETTINGS}
      mapStyle={mapStyle ?? STYLES[scheme]}
      interactiveLayerIds={colors && !pointer.street ? [front.fill] : []}
      onLoad={onLoaded}
      onStyleData={restyle}
      onMoveEnd={onMoved}
      onIdle={mapSettled}
      {...pointer.handlers}
    >
      {colors && (
        <CoverageLayers
          buffer={buffer}
          colors={colors}
          beforeIds={beforeIds}
          focus={focus}
        />
      )}
      {colors && selectedCell && (
        <SelectedCell
          key={selectedCell[0]?.join()}
          boundary={selectedCell}
          color={colors.hover}
          beforeId={beforeIds.line}
        />
      )}
      {colors && <HoveredHome home={pointer.home} color={colors.hover} />}
      {colors && compared.marks.length > 0 && (
        <CompareMarks
          {...compared}
          color={colors.hover}
          beforeId={beforeIds.line}
        />
      )}
      {you && (
        <YouMarker key={`${you.lng},${you.lat}`} lng={you.lng} lat={you.lat} />
      )}
      {marker && <PlaceMarker lng={marker.lng} lat={marker.lat} />}
      {aim && <CellAim {...aim} />}
    </MapGL>
  );
}
