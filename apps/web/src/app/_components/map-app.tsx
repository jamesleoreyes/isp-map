"use client";

import type { Filter } from "@isp-map/core";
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
import { describeFilter } from "../_lib/describe";
import { MAPBOX_TOKEN } from "../_lib/settings";
import type { HoveredCell } from "../_lib/use-cell-hover";
import { useFilter } from "../_lib/use-filter";
import { useMapView } from "../_lib/use-map-view";
import { useMediaQuery, WIDE } from "../_lib/use-media-query";
import { useSelection } from "../_lib/use-selection";
import { AddressSearch } from "./address-search";
import { FilterBar } from "./filter-bar";
import { FilterSheet } from "./filter-sheet";
import { Legend } from "./legend";
import { MapCard } from "./map-card";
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

type SearchProps = ComponentProps<typeof AddressSearch>;

/** The search and the filters: the whole bar on a wide screen, one line that opens it on a narrow one. */
function SearchCard({
  near,
  onPick,
  filter,
  onChange,
  isps,
  area,
  ispName,
}: {
  near: SearchProps["near"];
  onPick: SearchProps["onPick"];
  filter: Filter;
  onChange: (next: Filter) => void;
  isps: IspsAnswer;
  area: AreaIspsAnswer;
  ispName?: string;
}) {
  return (
    <MapCard className="top-3 left-3 flex w-[min(30rem,calc(100%-1.5rem))] flex-col gap-3">
      <AddressSearch near={near} onPick={onPick} />
      <div className="hidden lg:block">
        <FilterBar
          filter={filter}
          onChange={onChange}
          isps={isps}
          area={area}
        />
      </div>
      <div className="lg:hidden">
        <FilterSheet
          filter={filter}
          onChange={onChange}
          isps={isps}
          area={area}
          ispName={ispName}
        />
      </div>
    </MapCard>
  );
}

/** The live release, its ISPs, and the one the filter names. */
function useRelease(filter: Filter) {
  const meta = useQuery(metaQuery);
  const vintage = meta.data?.vintage;
  const isps = useQuery({
    ...ispsQuery(vintage?.id ?? ""),
    enabled: !!vintage,
  });
  const isp = isps.data?.find((item) => item.slug === filter.isp);
  return { meta, vintage, isps, isp };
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

/** The legend: across the foot of a narrow screen, at the corner of a wide one. */
function LegendCard(props: ComponentProps<typeof Legend>) {
  return (
    <MapCard className="inset-x-3 bottom-8 lg:inset-x-auto lg:left-3 lg:w-88">
      <Legend {...props} />
    </MapCard>
  );
}

/** The outline of the hexagon a panel is open for, once its answer is in. */
function selectedBoundary(picked: ReturnType<typeof useSelection>) {
  return picked.selection?.kind === "cell"
    ? (picked.cell.data?.cell.boundary ?? null)
    : null;
}

/** The page: the map, the search, its filters, its legend, and the panel for what's picked. */
export function MapApp() {
  const [filter, setFilter] = useFilter();
  const [hovered, setHovered] = useState<HoveredCell | null>(null);
  const mapRef = useRef<MapRef>(null);
  const { meta, vintage, isps, isp } = useRelease(filter);
  const wide = useMediaQuery(WIDE);
  const picked = useSelection(mapRef, vintage?.id, filter, wide);
  const near = useNear(mapRef);
  const { initial, view, onMoveEnd } = useMapView(mapRef);
  const area = useQuery(areaIspsQuery(vintage?.id ?? "", view));
  const { selection } = picked;

  if (!MAPBOX_TOKEN) return <MissingToken />;
  return (
    <>
      {vintage && (
        <CoverageMap
          mapRef={mapRef}
          tiles={tileUrl(vintage.id, filter)}
          onHover={setHovered}
          onCellClick={picked.pickCell}
          selectedCell={selectedBoundary(picked)}
          marker={selection?.kind === "place" ? selection.place : null}
          initial={initial}
          onMoveEnd={onMoveEnd}
        />
      )}
      {meta.isError && (
        <Notice>
          The map&apos;s data isn&apos;t reachable right now. Try again in a
          moment.
        </Notice>
      )}
      <SearchCard
        near={near}
        onPick={picked.pickPlace}
        filter={filter}
        onChange={setFilter}
        isps={isps.data ?? []}
        area={area.data ?? []}
        ispName={isp?.name}
      />
      <LegendCard
        title={describeFilter(filter, isp?.name)}
        asOf={vintage?.asOf}
        hovered={hovered}
      />
      {vintage && (
        <SelectionPanel
          vintage={vintage.id}
          asOf={vintage.asOf}
          filter={filter}
          ispName={isp?.name}
          picked={picked}
        />
      )}
    </>
  );
}
