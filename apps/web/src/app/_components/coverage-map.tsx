"use client";

import { type RefObject, useCallback, useState } from "react";
import MapGL, {
  type MapMouseEvent,
  type MapProps,
  type MapRef,
} from "react-map-gl/mapbox";
import { copyIds } from "../_lib/coverage-buffer";
import { type MapColors, readMapColors } from "../_lib/map-colors";
import { MAPBOX_TOKEN } from "../_lib/settings";
import { cellOf, type HoveredCell, useCellHover } from "../_lib/use-cell-hover";
import { useCoverageBuffer } from "../_lib/use-coverage-buffer";
import { CoverageLayers } from "./coverage-layers";
import { PlaceMarker, SelectedCell } from "./selection-layers";

const LIGHT_STYLE = "mapbox://styles/mapbox/light-v11";

/**
 * The map's colors once the style has loaded, the first road layer to draw
 * the cells under, and the first label layer to draw outlines under.
 */
function useStyleInfo(mapRef: RefObject<MapRef | null>) {
  const [colors, setColors] = useState<MapColors | null>(null);
  const [beforeId, setBeforeId] = useState<string | undefined>();
  const [labelsId, setLabelsId] = useState<string | undefined>();
  const onLoad = useCallback(() => {
    const map = mapRef.current?.getMap();
    if (!map) return;
    setColors(readMapColors());
    // Under the first road, so roads and every label stay on top.
    const layers = map.getStyle()?.layers ?? [];
    setBeforeId(
      layers.find((layer) => /^(tunnel|road|bridge)/.test(layer.id))?.id,
    );
    setLabelsId(layers.find((layer) => layer.type === "symbol")?.id);
  }, [mapRef]);
  return { colors, beforeId, labelsId, onLoad };
}

/** The map: Mapbox's light style, with the coverage cells under its roads and labels. */
export function CoverageMap({
  mapRef,
  tiles,
  onHover,
  onCellClick,
  selectedCell,
  marker,
  mapStyle = LIGHT_STYLE,
}: {
  mapRef: RefObject<MapRef | null>;
  tiles: string;
  onHover: (cell: HoveredCell | null) => void;
  /** A click on a cell, or null for a click anywhere else. */
  onCellClick: (h3: string | null) => void;
  /** The outline of the cell a panel is open for. */
  selectedCell: [number, number][] | null;
  /** The address a panel is open for. */
  marker: { lng: number; lat: number } | null;
  /** The basemap, Mapbox's light style unless given. */
  mapStyle?: MapProps["mapStyle"];
}) {
  const { colors, beforeId, labelsId, onLoad } = useStyleInfo(mapRef);
  const buffer = useCoverageBuffer(mapRef, tiles);
  const front = copyIds(buffer.front);
  const { onMouseMove, onMouseLeave } = useCellHover(
    mapRef,
    front.source,
    onHover,
  );
  const onClick = useCallback(
    (event: MapMouseEvent) =>
      onCellClick(cellOf(event.features?.[0])?.h3 ?? null),
    [onCellClick],
  );
  return (
    <MapGL
      ref={mapRef}
      mapboxAccessToken={MAPBOX_TOKEN}
      initialViewState={{ longitude: -79.4, latitude: 35.3, zoom: 6 }}
      minZoom={3}
      maxZoom={16}
      mapStyle={mapStyle}
      projection="mercator"
      interactiveLayerIds={colors ? [front.fill] : []}
      onLoad={onLoad}
      onClick={onClick}
      onMouseMove={onMouseMove}
      onMouseLeave={onMouseLeave}
      style={{ position: "absolute", inset: 0 }}
    >
      {colors && (
        <CoverageLayers buffer={buffer} colors={colors} beforeId={beforeId} />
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
