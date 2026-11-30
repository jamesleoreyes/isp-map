"use client";

import { type RefObject, useCallback, useRef, useState } from "react";
import MapGL, { type MapProps, type MapRef } from "react-map-gl/mapbox";
import { copyIds } from "../_lib/coverage-buffer";
import { type MapColors, readMapColors } from "../_lib/map-colors";
import { MAPBOX_TOKEN } from "../_lib/settings";
import { type HoveredCell, useCellHover } from "../_lib/use-cell-hover";
import { useCoverageBuffer } from "../_lib/use-coverage-buffer";
import { CoverageLayers } from "./coverage-layers";

const LIGHT_STYLE = "mapbox://styles/mapbox/light-v11";

/** The map's colors, and the first road layer to draw the cells under, once the style has loaded. */
function useStyleInfo(mapRef: RefObject<MapRef | null>) {
  const [colors, setColors] = useState<MapColors | null>(null);
  const [beforeId, setBeforeId] = useState<string | undefined>();
  const onLoad = useCallback(() => {
    const map = mapRef.current?.getMap();
    if (!map) return;
    setColors(readMapColors());
    // Under the first road, so roads and every label stay on top.
    const layers = map.getStyle()?.layers ?? [];
    setBeforeId(
      layers.find((layer) => /^(tunnel|road|bridge)/.test(layer.id))?.id,
    );
  }, [mapRef]);
  return { colors, beforeId, onLoad };
}

/** The map: Mapbox's light style, with the coverage cells under its roads and labels. */
export function CoverageMap({
  tiles,
  onHover,
  mapStyle = LIGHT_STYLE,
}: {
  tiles: string;
  onHover: (cell: HoveredCell | null) => void;
  /** The basemap, Mapbox's light style unless given. */
  mapStyle?: MapProps["mapStyle"];
}) {
  const mapRef = useRef<MapRef>(null);
  const { colors, beforeId, onLoad } = useStyleInfo(mapRef);
  const buffer = useCoverageBuffer(mapRef, tiles);
  const front = copyIds(buffer.front);
  const { onMouseMove, onMouseLeave } = useCellHover(
    mapRef,
    front.source,
    onHover,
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
      onMouseMove={onMouseMove}
      onMouseLeave={onMouseLeave}
      style={{ position: "absolute", inset: 0 }}
    >
      {colors && (
        <CoverageLayers buffer={buffer} colors={colors} beforeId={beforeId} />
      )}
    </MapGL>
  );
}
