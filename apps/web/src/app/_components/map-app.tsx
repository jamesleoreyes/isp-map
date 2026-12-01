"use client";

import type { Filter } from "@isp-map/core";
import type { IspsAnswer } from "@isp-map/validation";
import { useQuery } from "@tanstack/react-query";
import dynamic from "next/dynamic";
import {
  type ComponentProps,
  type ReactNode,
  useCallback,
  useRef,
  useState,
} from "react";
import type { MapRef } from "react-map-gl/mapbox";
import { ispsQuery, metaQuery, tileUrl } from "../_lib/api";
import { describeFilter } from "../_lib/describe";
import { MAPBOX_TOKEN } from "../_lib/settings";
import type { HoveredCell } from "../_lib/use-cell-hover";
import { useFilter } from "../_lib/use-filter";
import { useSelection } from "../_lib/use-selection";
import { AddressSearch } from "./address-search";
import { CellPanel } from "./cell-panel";
import { FilterBar } from "./filter-bar";
import { FilterSheet } from "./filter-sheet";
import { Legend } from "./legend";
import { PlacePanel } from "./place-panel";

// Mapbox draws with WebGL, which only a browser has.
const CoverageMap = dynamic(
  () => import("./coverage-map").then((module) => module.CoverageMap),
  { ssr: false },
);

/**
 * A card floating over the map. Its corners are its controls' radius plus its
 * padding, so the two curves run parallel; a shadow draws its edge, which
 * suits whatever the map puts behind it.
 */
function Panel({
  className,
  children,
}: {
  className: string;
  children: ReactNode;
}) {
  return (
    <div
      className={`absolute z-10 rounded-[calc(var(--radius-lg)+--spacing(3.5))] bg-background/95 p-3.5 shadow-(--shadow-panel) backdrop-blur ${className}`}
    >
      {children}
    </div>
  );
}

function Notice({ children }: { children: ReactNode }) {
  return (
    <div className="absolute inset-0 z-20 grid place-items-center p-6">
      <div className="max-w-md rounded-3xl bg-background p-5 text-sm shadow-(--shadow-panel)">
        {children}
      </div>
    </div>
  );
}

/** The panel for what's picked: beside the map on wide screens, over its foot on narrow ones. */
function SelectionPanel({
  vintage,
  asOf,
  filter,
  ispName,
  picked,
}: {
  vintage: string;
  asOf: string;
  filter: Filter;
  ispName?: string;
  picked: ReturnType<typeof useSelection>;
}) {
  const { selection, cell, close } = picked;
  if (!selection) return null;
  return (
    // It eases in when it opens; picking something else only changes what it holds.
    <Panel className="inset-x-3 bottom-3 z-20 flex max-h-[55%] flex-col transition-[opacity,translate] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] starting:opacity-0 motion-safe:starting:translate-y-2 lg:inset-x-auto lg:top-3 lg:right-3 lg:bottom-auto lg:max-h-[calc(100%-1.5rem)] lg:w-96">
      {selection.kind === "place" ? (
        <PlacePanel
          key={selection.place.id}
          vintage={vintage}
          place={selection.place}
          filter={filter}
          asOf={asOf}
          onClose={close}
        />
      ) : (
        <CellPanel
          answer={cell.data}
          failed={cell.isError}
          filter={filter}
          ispName={ispName}
          asOf={asOf}
          onClose={close}
        />
      )}
    </Panel>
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
  ispName,
}: {
  near: SearchProps["near"];
  onPick: SearchProps["onPick"];
  filter: Filter;
  onChange: (next: Filter) => void;
  isps: IspsAnswer;
  ispName?: string;
}) {
  return (
    <Panel className="top-3 left-3 flex w-[min(30rem,calc(100%-1.5rem))] flex-col gap-3">
      <AddressSearch near={near} onPick={onPick} />
      <div className="hidden lg:block">
        <FilterBar filter={filter} onChange={onChange} isps={isps} />
      </div>
      <div className="lg:hidden">
        <FilterSheet
          filter={filter}
          onChange={onChange}
          isps={isps}
          ispName={ispName}
        />
      </div>
    </Panel>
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

/** The page: the map, the search, its filters, its legend, and the panel for what's picked. */
export function MapApp() {
  const [filter, setFilter] = useFilter();
  const [hovered, setHovered] = useState<HoveredCell | null>(null);
  const mapRef = useRef<MapRef>(null);
  const { meta, vintage, isps, isp } = useRelease(filter);
  const picked = useSelection(mapRef, vintage?.id, filter);
  const near = useCallback(() => {
    const center = mapRef.current?.getCenter();
    return center ? { lng: center.lng, lat: center.lat } : null;
  }, []);
  const { selection } = picked;

  if (!MAPBOX_TOKEN) {
    return (
      <Notice>
        The map needs a Mapbox public token. Add{" "}
        <code>NEXT_PUBLIC_MAPBOX_TOKEN=pk.…</code> to the workspace&apos;s{" "}
        <code>.env</code> and restart the site.
      </Notice>
    );
  }
  return (
    <>
      {vintage && (
        <CoverageMap
          mapRef={mapRef}
          tiles={tileUrl(vintage.id, filter)}
          onHover={setHovered}
          onCellClick={picked.pickCell}
          selectedCell={
            selection?.kind === "cell"
              ? (picked.cell.data?.cell.boundary ?? null)
              : null
          }
          marker={selection?.kind === "place" ? selection.place : null}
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
        ispName={isp?.name}
      />
      <Panel className="inset-x-3 bottom-8 lg:inset-x-auto lg:left-3 lg:w-88">
        <Legend
          title={describeFilter(filter, isp?.name)}
          asOf={vintage?.asOf}
          hovered={hovered}
        />
      </Panel>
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
