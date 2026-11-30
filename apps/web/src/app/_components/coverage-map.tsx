"use client";

import { type RefObject, useCallback, useRef, useState } from "react";
import MapGL, {
  type MapMouseEvent,
  type MapProps,
  type MapRef,
} from "react-map-gl/mapbox";
import { type MapColors, readMapColors } from "../_lib/map-colors";
import { MAPBOX_TOKEN } from "../_lib/settings";
import {
  CELLS_LAYER,
  COVERAGE_SOURCE,
  CoverageLayers,
  FILL_LAYER,
} from "./coverage-layers";

const LIGHT_STYLE = "mapbox://styles/mapbox/light-v11";

/** The cell under the pointer, as the legend shows it. */
export type HoveredCell = {
  h3: string;
  share: number;
  homes: number;
  matched: number;
};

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

/** Outlines the cell under the pointer and reports it. */
function useCellHover(
  mapRef: RefObject<MapRef | null>,
  onHover: (cell: HoveredCell | null) => void,
) {
  const hovered = useRef<string | null>(null);
  const mark = useCallback(
    (id: string | null) => {
      const map = mapRef.current?.getMap();
      if (!map || hovered.current === id) return;
      const at = (cell: string) => ({
        source: COVERAGE_SOURCE,
        sourceLayer: CELLS_LAYER,
        id: cell,
      });
      if (hovered.current)
        map.setFeatureState(at(hovered.current), { hover: false });
      hovered.current = id;
      if (id) map.setFeatureState(at(id), { hover: true });
    },
    [mapRef],
  );
  const onMouseMove = useCallback(
    (event: MapMouseEvent) => {
      // A tile feature's properties, as mvt.ts in the API writes them.
      const feature = event.features?.[0] as
        | { properties?: Record<string, unknown> }
        | undefined;
      const props = feature?.properties;
      mark(props ? String(props.h3) : null);
      onHover(
        props
          ? {
              h3: String(props.h3),
              share: Number(props.s),
              homes: Number(props.n),
              matched: Number(props.m),
            }
          : null,
      );
    },
    [mark, onHover],
  );
  const onMouseLeave = useCallback(() => {
    mark(null);
    onHover(null);
  }, [mark, onHover]);
  return { onMouseMove, onMouseLeave };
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
  const { onMouseMove, onMouseLeave } = useCellHover(mapRef, onHover);
  return (
    <MapGL
      ref={mapRef}
      mapboxAccessToken={MAPBOX_TOKEN}
      initialViewState={{ longitude: -79.4, latitude: 35.3, zoom: 6 }}
      minZoom={3}
      maxZoom={16}
      mapStyle={mapStyle}
      projection="mercator"
      interactiveLayerIds={colors ? [FILL_LAYER] : []}
      onLoad={onLoad}
      onMouseMove={onMouseMove}
      onMouseLeave={onMouseLeave}
      style={{ position: "absolute", inset: 0 }}
    >
      {colors && (
        <CoverageLayers tiles={tiles} colors={colors} beforeId={beforeId} />
      )}
    </MapGL>
  );
}
