"use client";

import { DEFAULT_FILTER, type Filter } from "@isp-map/core";
import { Separator } from "@isp-map/ui/components/separator";
import type { AreaIspsAnswer, IspsAnswer } from "@isp-map/validation";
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
import { HOME_ZOOM } from "../_lib/homes";
import type { ColorBy, Coloring } from "../_lib/map-colors";
import { MAPBOX_TOKEN } from "../_lib/settings";
import type { HoveredCell } from "../_lib/use-cell-hover";
import { useColorBy } from "../_lib/use-color-by";
import { useFilter } from "../_lib/use-filter";
import { useMapView } from "../_lib/use-map-view";
import type { Matches } from "../_lib/use-matches-in-view";
import { useMediaQuery, WIDE } from "../_lib/use-media-query";
import { usePickHome } from "../_lib/use-pick-home";
import { useSelection } from "../_lib/use-selection";
import { AddressSearch } from "./address-search";
import { FilterBar } from "./filter-bar";
import { FilterSheet } from "./filter-sheet";
import { Legend } from "./legend";
import { MapCard } from "./map-card";
import { SelectionPanel } from "./selection-panel";
import { ThemeSwitch } from "./theme-switch";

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

type SearchProps = ComponentProps<typeof AddressSearch>;

/** The search and the filters: the whole bar on a wide screen, one line that opens it on a narrow one. */
function SearchCard({
  near,
  onPick,
  filter,
  onChange,
  isps,
  area,
  ispNames,
  colorBy,
  onColorBy,
}: {
  near: SearchProps["near"];
  onPick: SearchProps["onPick"];
  filter: Filter;
  onChange: (next: Filter) => void;
  isps: IspsAnswer;
  area: AreaIspsAnswer;
  ispNames: readonly string[];
  colorBy: ColorBy;
  onColorBy: (next: ColorBy) => void;
}) {
  return (
    <MapCard className="top-3 left-3 flex w-[min(30rem,calc(100%-1.5rem))] flex-col gap-3 lg:max-h-[calc(100dvh-16rem)]">
      <div className="flex gap-2">
        <div className="min-w-0 flex-1">
          <AddressSearch near={near} onPick={onPick} />
        </div>
        <ThemeSwitch />
      </div>
      <div className="hidden lg:flex lg:min-h-0 lg:flex-col lg:gap-4">
        <Separator />
        <h2 className="sr-only">Filters</h2>
        {/* On a short screen the filters scroll, rather than run under the legend. */}
        <div className="-mx-3.5 -my-1 min-h-0 overflow-y-auto overscroll-contain px-3.5 py-1">
          <FilterBar
            filter={filter}
            onChange={onChange}
            isps={isps}
            area={area}
            colorBy={colorBy}
            onColorBy={onColorBy}
          />
        </div>
      </div>
      <div className="lg:hidden">
        <FilterSheet
          filter={filter}
          onChange={onChange}
          isps={isps}
          area={area}
          ispNames={ispNames}
          colorBy={colorBy}
          onColorBy={onColorBy}
        />
      </div>
    </MapCard>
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

/** Where the map is centered, which the search ranks places near. */
function useNear(mapRef: RefObject<MapRef | null>) {
  return useCallback(() => {
    const center = mapRef.current?.getCenter();
    return center ? { lng: center.lng, lat: center.lat } : null;
  }, [mapRef]);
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
  const mapRef = useRef<MapRef>(null);
  const release = useRelease(filter);
  const wide = useMediaQuery(WIDE);
  const picked = useSelection(mapRef, release.vintage?.id, filter, wide);
  const pickHome = usePickHome(picked);
  const near = useNear(mapRef);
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
    mapRef,
    picked,
    pickHome,
    near,
    area,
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
          selectedCell={selectedBoundary(picked)}
          marker={
            picked.selection?.kind === "place" ? picked.selection.place : null
          }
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
        near={app.near}
        onPick={app.picked.pickPlace}
        filter={filter}
        onChange={app.setFilter}
        isps={app.isps.data ?? []}
        area={app.area.data ?? []}
        ispNames={ispNames}
        colorBy={app.colorBy}
        onColorBy={app.setColorBy}
      />
      <LegendCard
        filter={filter}
        ispNames={ispNames}
        coloring={app.coloring}
        asOf={vintage?.asOf}
        hovered={app.hovered}
        streetZoom={(app.view?.zoom ?? 0) >= HOME_ZOOM}
        noMatches={app.matches === "none"}
        onReset={() => app.setFilter({ ...DEFAULT_FILTER })}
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
