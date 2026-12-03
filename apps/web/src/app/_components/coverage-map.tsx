"use client";

import {
  memo,
  type RefObject,
  useCallback,
  useLayoutEffect,
  useState,
} from "react";
import MapGL, {
  type MapRef,
  type ViewStateChangeEvent,
} from "react-map-gl/mapbox";
import { firstWaterLayer, restyleBasemap } from "../_lib/basemap";
import { restyleOnce, styleUrl } from "../_lib/basemap-scheme";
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
import { MAPBOX_TOKEN } from "../_lib/settings";
import { useArrivalFlash } from "../_lib/use-arrival-flash";
import { useBasemapScheme } from "../_lib/use-basemap-scheme";
import type { Room } from "../_lib/use-cell-aim";
import type { HoveredCell } from "../_lib/use-cell-hover";
import type { Compared } from "../_lib/use-compared";
import { useCoverageBuffer } from "../_lib/use-coverage-buffer";
import type { ClickHandlers } from "../_lib/use-map-click";
import { useMapPointer } from "../_lib/use-map-pointer";
import { useMatchesInView } from "../_lib/use-matches-in-view";
import { useTheme } from "../_lib/use-theme";
import { CellAim } from "./cell-aim";
import { CellMarks, UNDER_MARKS } from "./cell-marks";
import { CompareMarks } from "./compare-marks";
import { type BeforeIds, CoverageLayers } from "./coverage-layers";
import {
  HoveredHome,
  PlaceMarker,
  SelectedCell,
  YouMarker,
} from "./selection-layers";

/** The map's settings that never change, the page it fills among them. */
const SETTINGS = {
  minZoom: ZOOM_LIMITS.min,
  maxZoom: ZOOM_LIMITS.max,
  projection: "mercator",
  // A double click or tap zooms the site's own way, onto the hexagon under
  // it (use-map-click.ts); Mapbox's would only step in around the point.
  doubleClickZoom: false,
  style: { position: "absolute", inset: 0 },
} as const;

/**
 * The map's style, in the scheme the page first had, and its colors once
 * it has loaded, read again when the scheme changes them, and the layers
 * the cells and their outlines go under. The style is restyled for the
 * cells as it loads, before it's drawn, and recolored for each scheme
 * after (use-basemap-scheme.ts), in the same commit as the cells' colors.
 */
function useStyleInfo(mapRef: RefObject<MapRef | null>) {
  const { scheme } = useTheme();
  const [first] = useState(scheme);
  const [loaded, setLoaded] = useState(false);
  const [colors, setColors] = useState<MapColors | null>(null);
  const [beforeIds, setBeforeIds] = useState<BeforeIds>({});
  const restyle = useCallback(() => {
    const map = mapRef.current?.getMap();
    if (map) restyleOnce(map, () => restyleBasemap(map, readBasemapColors()));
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
  useBasemapScheme(mapRef, { loaded, scheme, first });
  useLayoutEffect(() => {
    if (loaded && scheme) setColors(readMapColors());
  }, [loaded, scheme]);
  return { style: styleUrl(first), colors, beforeIds, onLoad, restyle };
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
  onMoveStart: () => void;
  /** Once the map has loaded, and whenever it stops moving: by hand, or by the site's own camera. */
  onMoveEnd?: (byHand: boolean) => void;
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

/**
 * The map: Mapbox's light or dark style, in the page's scheme, with the
 * coverage cells under its water, roads and names. It draws again only
 * when what it's given changes, never for the page's other state.
 */
export const CoverageMap = memo(function CoverageMap({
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
  onMoveStart,
  onMoveEnd,
  onInView,
  focus,
  onHomeClick,
  onDoubleClick,
  room,
}: CoverageMapProps) {
  const { style, colors, beforeIds, onLoad, restyle } = useStyleInfo(mapRef);
  const buffer = useCoverageBuffer(mapRef, { tiles, coloring });
  const front = copyIds(buffer.front);
  const pointer = useMapPointer(mapRef, colors !== null, front, {
    onHover,
    onCellClick,
    onHomeClick,
    onDoubleClick,
  });
  const aim = pointer.aimAt && { mapRef, front, room, aimAt: pointer.aimAt };
  useMatchesInView(mapRef, front, colors !== null, onInView);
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
      mapStyle={style}
      interactiveLayerIds={colors && !pointer.street ? [front.fill] : []}
      onLoad={onLoaded}
      onStyleData={restyle}
      onMoveStart={onMoveStart}
      onMoveEnd={onMoved}
      {...pointer.handlers}
    >
      {/* The marks come before the cells, which go under them. */}
      {colors && <CellMarks colors={colors} beforeIds={beforeIds} />}
      {colors && (
        <CoverageLayers
          buffer={buffer}
          colors={colors}
          beforeIds={UNDER_MARKS}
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
});
