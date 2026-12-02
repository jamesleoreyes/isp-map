"use client";

import { type RefObject, useCallback, useEffect, useRef } from "react";
import type { MapMouseEvent, MapRef } from "react-map-gl/mapbox";
import { sameCell } from "./aim";
import { CELLS_LAYER } from "./coverage-buffer";

/** The cell under the pointer, as the legend shows it. */
export type HoveredCell = {
  h3: string;
  share: number;
  homes: number;
  matched: number;
  /** The best download tier the filter's technologies and upload reach there, or 0. */
  best: number;
};

/** A tile feature's cell, from the properties mvt.ts in the API writes. */
export function cellOf(feature: unknown): HoveredCell | null {
  const props = (
    feature as { properties?: Record<string, unknown> | null } | undefined
  )?.properties;
  if (!props) return null;
  return {
    h3: String(props.h3),
    share: Number(props.s),
    homes: Number(props.n),
    matched: Number(props.m),
    best: Number(props.b ?? 0),
  };
}

/**
 * When the copies trade places, the outline moves to the copy now on show,
 * and the legend's numbers are read again from its tiles, which are for the
 * new filter. Returns the source the outline is in.
 */
function useFollowSwap(
  mapRef: RefObject<MapRef | null>,
  source: string,
  hovered: RefObject<string | null>,
  onHover: (cell: HoveredCell | null) => void,
) {
  const outlined = useRef(source);
  useEffect(() => {
    const map = mapRef.current?.getMap();
    const previous = outlined.current;
    outlined.current = source;
    if (!map || previous === source) return;
    if (map.getSource(previous)) {
      map.removeFeatureState({ source: previous, sourceLayer: CELLS_LAYER });
    }
    const id = hovered.current;
    if (!id) return;
    map.setFeatureState(
      { source, sourceLayer: CELLS_LAYER, id },
      { hover: true },
    );
    const [feature] = map.querySourceFeatures(source, {
      sourceLayer: CELLS_LAYER,
      filter: ["==", ["get", "h3"], id],
    });
    onHover(cellOf(feature));
  }, [mapRef, source, hovered, onHover]);
  return outlined;
}

/**
 * Outlines the cell under the pointer, in the copy on show, and reports it.
 * A touch screen aims instead (use-cell-aim.ts), with the same outline and
 * report, but only when what it aims at says something new.
 */
export function useCellHover(
  mapRef: RefObject<MapRef | null>,
  source: string,
  onHover: (cell: HoveredCell | null) => void,
) {
  const hovered = useRef<string | null>(null);
  // What the legend was last told, from the pointer, an aim or a swap.
  const told = useRef<HoveredCell | null>(null);
  const report = useCallback(
    (cell: HoveredCell | null) => {
      told.current = cell;
      onHover(cell);
    },
    [onHover],
  );
  const outlined = useFollowSwap(mapRef, source, hovered, report);
  const mark = useCallback(
    (id: string | null) => {
      const map = mapRef.current?.getMap();
      if (!map || hovered.current === id) return;
      const at = (cell: string) => ({
        source: outlined.current,
        sourceLayer: CELLS_LAYER,
        id: cell,
      });
      if (hovered.current) {
        map.setFeatureState(at(hovered.current), { hover: false });
      }
      hovered.current = id;
      if (id) map.setFeatureState(at(id), { hover: true });
      // A cell opens its panel when clicked.
      map.getCanvas().style.cursor = id ? "pointer" : "";
    },
    [mapRef, outlined],
  );
  const onMouseMove = useCallback(
    (event: MapMouseEvent) => {
      const cell = cellOf(event.features?.[0]);
      mark(cell?.h3 ?? null);
      report(cell);
    },
    [mark, report],
  );
  const onMouseLeave = useCallback(() => {
    mark(null);
    report(null);
  }, [mark, report]);
  const aimAt = useCallback(
    (cell: HoveredCell | null) => {
      mark(cell?.h3 ?? null);
      if (!sameCell(told.current, cell)) report(cell);
    },
    [mark, report],
  );
  return { onMouseMove, onMouseLeave, aimAt };
}
