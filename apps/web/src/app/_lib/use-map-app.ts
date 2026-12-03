"use client";

import type { Filter } from "@isp-map/core";
import { useQuery } from "@tanstack/react-query";
import {
  type RefObject,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { MapRef } from "react-map-gl/mapbox";
import { areaIspsQuery, ispsQuery, metaQuery } from "./api";
import { panelCover } from "./camera";
import { type Compare, useCompare } from "./compare";
import { type Focus, sameFocus } from "./focus";
import type { Suggestion } from "./geocode";
import { createHoverStore } from "./hover-store";
import { type InView, NOTHING_IN_VIEW, sameInView } from "./in-view";
import type { Coloring } from "./map-colors";
import { pinOf } from "./pins";
import { asDrawn, reveal, revealWhole } from "./reveal";
import { useColorBy } from "./use-color-by";
import { type Compared, useCompared } from "./use-compared";
import { useDoubleZoom } from "./use-double-zoom";
import { useFilter } from "./use-filter";
import { useFindMe } from "./use-locate";
import { useMapView } from "./use-map-view";
import { ROOMY, useMediaQuery, WIDE } from "./use-media-query";
import { usePageKeys } from "./use-page-keys";
import { usePickHome } from "./use-pick-home";
import { useResetFilters } from "./use-reset-filters";
import { type Comparing, useSelection } from "./use-selection";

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

// How long the panel takes to widen as comparing starts, and a little more.
const WIDEN_MS = 250;

/**
 * Comparing widens the panel, which can come over the place it starts
 * from; once it has, that place is moved out from under it, so its letter
 * shows on the map. Side by side, the panel grows as places join, so the
 * place goes clear of all it may grow to, below it.
 */
function useStartInView(
  mapRef: RefObject<MapRef | null>,
  wide: boolean,
  comparing: Comparing,
  first: Compared | undefined,
) {
  const point = useRef(first?.point ?? null);
  useEffect(() => {
    point.current = first?.point ?? null;
  });
  useEffect(() => {
    if (!comparing || !wide) return;
    const timer = setTimeout(() => {
      const map = mapRef.current;
      if (!map || !point.current) return;
      const cover = asDrawn(
        map,
        panelCover(map, wide),
        comparing === "columns",
      );
      reveal(map, point.current, cover);
    }, WIDEN_MS);
    return () => clearTimeout(timer);
  }, [comparing, wide, mapRef]);
}

/**
 * What's picked, and the places compared, only ever in memory: while
 * places are compared, a pick joins them, or once they're full, waits to
 * be swapped in, and the map holds still for it.
 */
function usePicks(
  mapRef: RefObject<MapRef | null>,
  vintage: string | undefined,
  filter: Filter,
  wide: boolean,
) {
  const comparing = useState(false);
  const roomy = useMediaQuery(ROOMY);
  const layout: Comparing = comparing[0]
    ? wide && roomy
      ? "columns"
      : "tabs"
    : null;
  const picked = useSelection(mapRef, vintage, filter, wide, layout);
  const compare = useCompare(picked.selection, comparing);
  const { compared, waiting } = useCompared(
    compare.pins,
    compare.waiting,
    vintage ?? "",
    filter,
  );
  useStartInView(mapRef, wide, layout, compared[0]);
  const show = useShowCompared(mapRef, wide, layout, compared);
  // The panel is open while something's picked, or places are compared,
  // even none yet: what the camera keeps clear of.
  const panelOpen = picked.selection !== null || compare.active;
  return { picked, compare, compared, waiting, show, panelOpen };
}

/**
 * Brings a place compared wholly into view, clear of the cards, if any of
 * it is hidden or off the screen: as its tab opens, so the place picked
 * out on the map is in sight.
 */
function useShowCompared(
  mapRef: RefObject<MapRef | null>,
  wide: boolean,
  comparing: Comparing,
  compared: readonly Compared[],
) {
  const places = useRef(compared);
  useEffect(() => {
    places.current = compared;
  });
  return useCallback(
    (key: string) => {
      const map = mapRef.current;
      const place = places.current.find((c) => c.pin.key === key);
      if (!map || !place?.point) return;
      const cover = panelCover(map, wide);
      revealWhole(
        map,
        { point: place.point, boundary: place.boundary },
        asDrawn(map, cover, comparing === "columns"),
      );
    },
    [mapRef, wide, comparing],
  );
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
  const { picked, compare, compared, waiting, show, panelOpen } = usePicks(
    mapRef,
    release.vintage?.id,
    filter,
    wide,
  );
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
    ...filtering,
    ...readout,
    findMe,
    keys,
    compare,
    compared,
    waiting,
    showCompared: show,
    panelOpen,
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
