"use client";

import { type RefObject, useCallback, useEffect, useState } from "react";
import MapGL, {
  type MapMouseEvent,
  type MapProps,
  type MapRef,
  type ViewStateChangeEvent,
} from "react-map-gl/mapbox";
import { copyIds } from "../_lib/coverage-buffer";
import {
  type Coloring,
  type MapColors,
  readMapColors,
} from "../_lib/map-colors";
import { MAPBOX_TOKEN } from "../_lib/settings";
import { cellOf, type HoveredCell, useCellHover } from "../_lib/use-cell-hover";
import { useCoverageBuffer } from "../_lib/use-coverage-buffer";
import { useColorScheme } from "../_lib/use-media-query";
import { CoverageLayers } from "./coverage-layers";
import { PlaceMarker, SelectedCell } from "./selection-layers";

// The two share their layers' ids, so the cells go under the same road in each.
const STYLES = {
  light: "mapbox://styles/mapbox/light-v11",
  dark: "mapbox://styles/mapbox/dark-v11",
};

/**
 * The map's colors once the style has loaded, read again when the scheme
 * changes them; the first road layer to draw the cells under, and the first
 * label layer to draw outlines under.
 */
function useStyleInfo(mapRef: RefObject<MapRef | null>, scheme: string) {
  const [loaded, setLoaded] = useState(false);
  const [colors, setColors] = useState<MapColors | null>(null);
  const [beforeId, setBeforeId] = useState<string | undefined>();
  const [labelsId, setLabelsId] = useState<string | undefined>();
  const onLoad = useCallback(() => {
    const map = mapRef.current?.getMap();
    if (!map) return;
    // Under the first road, so roads and every label stay on top.
    const layers = map.getStyle()?.layers ?? [];
    setBeforeId(
      layers.find((layer) => /^(tunnel|road|bridge)/.test(layer.id))?.id,
    );
    setLabelsId(layers.find((layer) => layer.type === "symbol")?.id);
    setLoaded(true);
  }, [mapRef]);
  useEffect(() => {
    if (loaded && scheme) setColors(readMapColors());
  }, [loaded, scheme]);
  return { colors, beforeId, labelsId, onLoad };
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

/** The map: Mapbox's light or dark style, as the system asks, with the coverage cells under its roads and labels. */
export function CoverageMap({
  mapRef,
  tiles,
  coloring,
  onHover,
  onCellClick,
  selectedCell,
  marker,
  initial,
  onMoveEnd,
  mapStyle,
}: {
  mapRef: RefObject<MapRef | null>;
  tiles: string;
  /** What the cells' colors stand for, and the filter's slowest download. */
  coloring: Coloring;
  onHover: (cell: HoveredCell | null) => void;
  /** A click on a cell, or null for a click anywhere else, and where it landed. */
  onCellClick: (h3: string | null, at: { lng: number; lat: number }) => void;
  /** The outline of the cell a panel is open for. */
  selectedCell: [number, number][] | null;
  /** The address a panel is open for. */
  marker: { lng: number; lat: number } | null;
  /** Where the map opens. */
  initial: { lat: number; lng: number; zoom: number };
  /** Once the map has loaded, and whenever it stops moving: by hand, or by the site's own camera. */
  onMoveEnd?: (byHand: boolean) => void;
  /** The basemap, Mapbox's light or dark style unless given. */
  mapStyle?: MapProps["mapStyle"];
}) {
  const scheme = useColorScheme();
  const { colors, beforeId, labelsId, onLoad } = useStyleInfo(mapRef, scheme);
  const buffer = useCoverageBuffer(mapRef, tiles);
  const front = copyIds(buffer.front);
  const { onMouseMove, onMouseLeave } = useCellHover(
    mapRef,
    front.source,
    onHover,
  );
  const onClick = useCallback(
    (event: MapMouseEvent) =>
      onCellClick(cellOf(event.features?.[0])?.h3 ?? null, event.lngLat),
    [onCellClick],
  );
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
      minZoom={3}
      maxZoom={16}
      mapStyle={mapStyle ?? STYLES[scheme]}
      projection="mercator"
      interactiveLayerIds={colors ? [front.fill] : []}
      onLoad={onLoaded}
      onMoveEnd={onMoved}
      onClick={onClick}
      onMouseMove={onMouseMove}
      onMouseLeave={onMouseLeave}
      style={{ position: "absolute", inset: 0 }}
    >
      {colors && (
        <CoverageLayers
          buffer={buffer}
          colors={colors}
          coloring={coloring}
          beforeId={beforeId}
        />
      )}
      {colors && selectedCell && (
        <SelectedCell
          boundary={selectedCell}
          color={colors.hover}
          beforeId={labelsId}
        />
      )}
      {marker && <PlaceMarker lng={marker.lng} lat={marker.lat} />}
    </MapGL>
  );
}
