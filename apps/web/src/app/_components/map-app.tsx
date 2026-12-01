"use client";

import type { Filter } from "@isp-map/core";
import { useQuery } from "@tanstack/react-query";
import dynamic from "next/dynamic";
import {
  type ComponentProps,
  type ReactNode,
  type RefObject,
  useCallback,
  useRef,
  useState,
} from "react";
import type { MapRef } from "react-map-gl/mapbox";
import { areaIspsQuery, ispsQuery, metaQuery, tileUrl } from "../_lib/api";
import { describeBest, describeFilter } from "../_lib/describe";
import type { Suggestion } from "../_lib/geocode";
import { HOME_ZOOM } from "../_lib/homes";
import type { Coloring } from "../_lib/map-colors";
import { MAPBOX_TOKEN } from "../_lib/settings";
import type { HoveredCell } from "../_lib/use-cell-hover";
import { useColorBy } from "../_lib/use-color-by";
import { useDoubleZoom } from "../_lib/use-double-zoom";
import { useFilter } from "../_lib/use-filter";
import type { Point } from "../_lib/use-locate";
import { useMapView } from "../_lib/use-map-view";
import type { Matches } from "../_lib/use-matches-in-view";
import { useMediaQuery, WIDE } from "../_lib/use-media-query";
import { usePickHome } from "../_lib/use-pick-home";
import { useResetFilters } from "../_lib/use-reset-filters";
import { useSelection } from "../_lib/use-selection";
import { Legend } from "./legend";
import { MapCard } from "./map-card";
import { MapToolbar } from "./map-toolbar";
import { SearchCard } from "./search-card";
import { SelectionPanel } from "./selection-panel";

// Mapbox draws with WebGL, which only a browser has.
const CoverageMap = dynamic(
  () => import("./coverage-map").then((module) => module.CoverageMap),
  { ssr: false },
);

function Notice({ children }: { children: ReactNode }) {
  return (
    <div className="absolute inset-0 z-20 grid place-items-center p-6">
      <div className="max-w-md rounded-3xl bg-background p-5 text-sm shadow-(--shadow-panel)">
        {children}
      </div>
    </div>
  );
}

/** The live release, its ISPs, and the names of those the filter picks. */
function useRelease(filter: Filter) {
  const meta = useQuery(metaQuery);
  const vintage = meta.data?.vintage;
  const isps = useQuery({
    ...ispsQuery(vintage?.id ?? ""),
    enabled: !!vintage,
  });
  const bySlug = new Map(isps.data?.map((isp) => [isp.slug, isp.name]));
  const ispNames = filter.isps.flatMap((slug) => bySlug.get(slug) ?? []);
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
  return { near, onPick: pickPlace, onClear };
}

function MissingToken() {
  return (
    <Notice>
      The map needs a Mapbox public token. Add{" "}
      <code>NEXT_PUBLIC_MAPBOX_TOKEN=pk.…</code> to the workspace&apos;s{" "}
      <code>.env</code> and restart the site.
    </Notice>
  );
}

/** The legend, titled with the filter: across the foot of a narrow screen, at the corner of a wide one. */
function LegendCard({
  filter,
  ispNames,
  ...props
}: Omit<ComponentProps<typeof Legend>, "title"> & {
  filter: Filter;
  ispNames: readonly string[];
}) {
  const title =
    props.coloring.by === "best"
      ? describeBest(filter, ispNames)
      : describeFilter(filter, ispNames);
  return (
    <MapCard className="inset-x-3 bottom-8 lg:inset-x-auto lg:left-3 lg:w-88">
      <Legend title={title} {...props} />
    </MapCard>
  );
}

/** The outline of the hexagon a panel is open for, once its own answer is in. */
function selectedBoundary(picked: ReturnType<typeof useSelection>) {
  const { selection } = picked;
  const cell = picked.cell.data?.cell;
  return selection?.kind === "cell" && cell?.h3 === selection.h3
    ? cell.boundary
    : null;
}

/** Everything the page holds: the filter and its coloring, the release, what's hovered and picked, and the map's view. */
function useMapApp() {
  const [filter, setFilter] = useFilter();
  const [colorBy, setColorBy] = useColorBy();
  const [hovered, setHovered] = useState<HoveredCell | null>(null);
  const [matches, setMatches] = useState<Matches>("unknown");
  // Only ever in memory: it moves and marks the map, and goes nowhere.
  const [you, setYou] = useState<Point | null>(null);
  const mapRef = useRef<MapRef>(null);
  const release = useRelease(filter);
  const wide = useMediaQuery(WIDE);
  const picked = useSelection(mapRef, release.vintage?.id, filter, wide);
  const pickHome = usePickHome(picked);
  const zoomIn = useDoubleZoom(mapRef, wide);
  const search = useSearch(mapRef, picked);
  const reset = useResetFilters({ filter, setFilter, colorBy, setColorBy });
  const mapView = useMapView(mapRef);
  const area = useQuery(areaIspsQuery(release.vintage?.id ?? "", mapView.view));
  const coloring: Coloring = { by: colorBy, minDown: filter.down };
  return {
    ...release,
    ...mapView,
    filter,
    setFilter,
    colorBy,
    setColorBy,
    coloring,
    hovered,
    setHovered,
    matches,
    setMatches,
    you,
    setYou,
    mapRef,
    picked,
    pickHome,
    zoomIn,
    search,
    reset,
    area,
    wide,
  };
}

type App = ReturnType<typeof useMapApp>;

/** The map, once the live release is known, or word that its data can't be reached. */
function MapView({ app }: { app: App }) {
  const { vintage, picked } = app;
  return (
    <>
      {vintage && (
        <CoverageMap
          mapRef={app.mapRef}
          tiles={tileUrl(vintage.id, app.filter)}
          coloring={app.coloring}
          onHover={app.setHovered}
          onCellClick={picked.pickCell}
          onHomeClick={app.pickHome}
          onDoubleClick={app.zoomIn}
          selectedCell={selectedBoundary(picked)}
          marker={
            picked.selection?.kind === "place" ? picked.selection.place : null
          }
          you={app.you}
          initial={app.initial}
          onMoveEnd={app.onMoveEnd}
          onMatches={app.setMatches}
        />
      )}
      {app.meta.isError && (
        <Notice>
          The map&apos;s data isn&apos;t reachable right now. Try again in a
          moment.
        </Notice>
      )}
    </>
  );
}

/** The page: the map, the search, its filters, its legend, and the panel for what's picked. */
export function MapApp() {
  const app = useMapApp();
  const { filter, vintage, ispNames } = app;
  if (!MAPBOX_TOKEN) return <MissingToken />;
  return (
    <>
      <MapView app={app} />
      <SearchCard
        search={app.search}
        filters={{
          filter,
          onChange: app.setFilter,
          isps: app.isps.data ?? [],
          area: app.area.data ?? [],
          ispNames,
          colorBy: app.colorBy,
          onColorBy: app.setColorBy,
          reset: app.reset,
        }}
      />
      <MapToolbar
        mapRef={app.mapRef}
        ready={app.view !== null}
        wide={app.wide}
        panelOpen={app.picked.selection !== null}
        onLocated={app.setYou}
      />
      <LegendCard
        filter={filter}
        ispNames={ispNames}
        coloring={app.coloring}
        asOf={vintage?.asOf}
        hovered={app.hovered}
        streetZoom={(app.view?.zoom ?? 0) >= HOME_ZOOM}
        noMatches={app.matches === "none"}
        onReset={app.reset.onReset}
      />
      {vintage && (
        <SelectionPanel
          vintage={vintage.id}
          asOf={vintage.asOf}
          filter={filter}
          ispNames={ispNames}
          picked={app.picked}
        />
      )}
    </>
  );
}
