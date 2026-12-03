"use client";

import type { Filter } from "@isp-map/core";
import { useQuery } from "@tanstack/react-query";
import { type RefObject, useCallback, useMemo, useRef, useState } from "react";
import type { MapRef } from "react-map-gl/mapbox";
import { areaIspsQuery, ispsQuery, metaQuery } from "./api";
import { type Compare, useCompare } from "./compare";
import { type Focus, sameFocus } from "./focus";
import type { Suggestion } from "./geocode";
import { createHeldMove, useHeldMoves } from "./held-move";
import { createHoverStore } from "./hover-store";
import { type InView, NOTHING_IN_VIEW, sameInView } from "./in-view";
import type { Coloring } from "./map-colors";
import { pinOf } from "./pins";
import { sideWidth } from "./side-width";
import { useColorBy } from "./use-color-by";
import { useCompared } from "./use-compared";
import { useDoubleZoom } from "./use-double-zoom";
import { useFilter } from "./use-filter";
import { useFitCompared } from "./use-fit-compared";
import { useFindMe } from "./use-locate";
import { useMapView } from "./use-map-view";
import { ROOMY, useMediaQuery, WIDE } from "./use-media-query";
import { usePageKeys } from "./use-page-keys";
import { usePickHome } from "./use-pick-home";
import { useResetFilters } from "./use-reset-filters";
import { useSelection } from "./use-selection";

/** The live release, its ISPs, and the names of those the filter picks. */
function useRelease(filter: Filter) {
  const meta = useQuery(metaQuery);
  const vintage = meta.data?.vintage;
  const isps = useQuery({
    ...ispsQuery(vintage?.id ?? ""),
    enabled: !!vintage,
  });
  const bySlug = useMemo(
    () => new Map(isps.data?.map((isp) => [isp.slug, isp.name])),
    [isps.data],
  );
  const ispNames = useMemo(
    () => filter.isps.flatMap((slug) => bySlug.get(slug) ?? []),
    [filter.isps, bySlug],
  );
  return { meta, vintage, isps, ispNames };
}

/**
 * What the search needs: where the map is centered, which it ranks places
 * near; what to do with a picked place; and, when it's cleared, to close
 * the panel for the address it had found, but nothing picked since.
 */
function useSearch(
  mapRef: RefObject<MapRef | null>,
  { selection, pickPlace, close }: ReturnType<typeof useSelection>,
) {
  const near = useCallback(() => {
    const center = mapRef.current?.getCenter();
    return center ? { lng: center.lng, lat: center.lat } : null;
  }, [mapRef]);
  const onClear = useCallback(
    (found: Suggestion | null) => {
      const shown = selection?.kind === "place" ? selection.place : null;
      if (found && shown?.id === found.id) close();
    },
    [selection, close],
  );
  return useMemo(
    () => ({ near, onPick: pickPlace, onClear }),
    [near, pickPlace, onClear],
  );
}

/** The outline of the hexagon a panel is open for, once its own answer is in. */
export function selectedBoundary(picked: ReturnType<typeof useSelection>) {
  const { selection } = picked;
  const cell = picked.cell.data?.cell;
  return selection?.kind === "cell" && cell?.h3 === selection.h3
    ? cell.boundary
    : null;
}

/**
 * What's picked, as the map marks it: a hexagon's outline, or an address's
 * marker. While places are compared, one among them goes by its letter
 * instead, so the only place outlined so is one waiting to be swapped in.
 */
export function pickedMarks(
  picked: ReturnType<typeof useSelection>,
  compare: Compare,
) {
  const { selection } = picked;
  const lettered =
    compare.active &&
    selection !== null &&
    compare.pins.some((pin) => pin.key === pinOf(selection).key);
  if (lettered) return { cell: null, marker: null };
  return {
    cell: selectedBoundary(picked),
    marker: selection?.kind === "place" ? selection.place : null,
  };
}

/**
 * What the map reads out as it's used: the cell under the pointer, in a
 * store of its own, so a move of the pointer never draws the page again
 * (hover-store.ts); what's in view; and the part of the legend's scale the
 * map picks out. A reading that says what the last said changes nothing.
 */
function useReadout() {
  const [hover] = useState(createHoverStore);
  const [inView, keepInView] = useState<InView>(NOTHING_IN_VIEW);
  const setInView = useCallback(
    (next: InView) =>
      keepInView((current) => (sameInView(current, next) ? current : next)),
    [],
  );
  const [focus, pickFocus] = useState<Focus | null>(null);
  const setFocus = useCallback(
    (next: Focus | null) =>
      pickFocus((current) => (sameFocus(current, next) ? current : next)),
    [],
  );
  return { hover, inView, setInView, focus, setFocus };
}

/**
 * What's picked, and the places compared, only ever in memory: while
 * places are compared, a pick joins them, or once they're full, waits to
 * be swapped in. A pick's camera move is held until the page has drawn the
 * panel it opens (held-move.ts). On a wide screen that panel is beside the
 * map, as wide as what it holds (side-width.ts).
 */
function usePicks(vintage: string | undefined, filter: Filter, wide: boolean) {
  const roomy = useMediaQuery(ROOMY);
  const comparing = useState(false);
  const [held] = useState(createHeldMove);
  const picked = useSelection(vintage, filter, {
    wide,
    comparing: comparing[0],
    hold: held.hold,
  });
  const compare = useCompare(picked.selection, comparing);
  const { compared, waiting } = useCompared(
    compare.pins,
    compare.waiting,
    vintage ?? "",
    filter,
  );
  // The panel is open while something's picked, or places are compared,
  // even none yet: what the camera keeps clear of.
  const panelOpen = picked.selection !== null || compare.active;
  const side = sideWidth({
    open: wide && panelOpen,
    comparing: compare.active,
    count: compare.pins.length,
    roomy,
  });
  return { picked, compare, compared, waiting, panelOpen, held, side };
}

/** The filter, what the cells' colors stand for, and the way back to the filter the site first shows. */
function useFiltering() {
  const [filter, setFilter] = useFilter();
  const [colorBy, setColorBy] = useColorBy();
  const coloring: Coloring = useMemo(
    () => ({ by: colorBy, minDown: filter.down }),
    [colorBy, filter.down],
  );
  const reset = useResetFilters({ filter, setFilter, colorBy, setColorBy });
  return { filter, setFilter, colorBy, setColorBy, coloring, reset };
}

/** Everything the page holds: the filter and its coloring, the release, what's hovered and picked, and the map's view. */
export function useMapApp() {
  const filtering = useFiltering();
  const { filter } = filtering;
  const readout = useReadout();
  const mapRef = useRef<MapRef>(null);
  const release = useRelease(filter);
  const wide = useMediaQuery(WIDE);
  const { picked, compare, compared, waiting, panelOpen, held, side } =
    usePicks(release.vintage?.id, filter, wide);
  // Once the page has drawn what a change opened, and the dock has laid
  // out the panel (map-app.tsx), the camera keeps the places compared in
  // view, and makes the move a pick held.
  const places = waiting ? [...compared, waiting] : compared;
  const show = useFitCompared(mapRef, wide, compare.active, places);
  const onMapReady = useHeldMoves(mapRef, held);
  // Where the visitor is, only ever in memory: it moves and marks the map.
  const findMe = useFindMe(mapRef, wide, panelOpen);
  const keys = usePageKeys({
    mapRef,
    wide,
    panelOpen,
    locate: findMe.locate,
  });
  const pickHome = usePickHome(picked);
  const zoomIn = useDoubleZoom(mapRef, wide);
  const search = useSearch(mapRef, picked);
  const mapView = useMapView(mapRef);
  const area = useQuery(areaIspsQuery(release.vintage?.id ?? "", mapView.view));
  return {
    ...release,
    ...mapView,
    onMapReady,
    ...filtering,
    ...readout,
    findMe,
    keys,
    compare,
    compared,
    waiting,
    showCompared: show,
    panelOpen,
    side,
    mapRef,
    picked,
    pickHome,
    zoomIn,
    search,
    area,
    wide,
  };
}

/** Everything the page holds, as the map and its cards read it. */
export type App = ReturnType<typeof useMapApp>;
