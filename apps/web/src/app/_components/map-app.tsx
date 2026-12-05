"use client";

import type { Filter } from "@isp-map/core";
import { Button } from "@isp-map/ui/components/button";
import { Spinner } from "@isp-map/ui/components/spinner";
import dynamic from "next/dynamic";
import {
  type ComponentProps,
  memo,
  type ReactNode,
  useMemo,
  useRef,
} from "react";
import { tileUrl } from "../_lib/api";
import { describeBest, describeFilter, panelPhrase } from "../_lib/describe";
import { HOME_ZOOM } from "../_lib/homes";
import { MAPBOX_TOKEN } from "../_lib/settings";
import type { Compared } from "../_lib/use-compared";
import { useDock } from "../_lib/use-dock";
import { type App, pickedMarks, useMapApp } from "../_lib/use-map-app";
import { useMapBusy } from "../_lib/use-map-busy";
import { Legend } from "./legend";
import { LoadingLine } from "./loading-line";
import { MapCard } from "./map-card";
import { MapToolbar } from "./map-toolbar";
import { SearchCard } from "./search-card";
import { SelectionPanel } from "./selection-panel";
import { ShortcutsDialog } from "./shortcuts-dialog";

// No places compared: the same each time, so the map's marks keep still.
const NOT_COMPARING = { marks: [] as readonly Compared[], lit: null };

// Mapbox draws with WebGL, which only a browser has.
const CoverageMap = dynamic(
  () => import("./coverage-map").then((module) => module.CoverageMap),
  { ssr: false },
);

// The map's code loads with the page, while the live release it waits for
// is asked for, rather than once the release is in.
if (typeof window !== "undefined") void import("./coverage-map");

type FilterProps = ComponentProps<typeof SearchCard>["filters"];

// Nothing in yet: the same each time, so the cards keep still.
const NO_ISPS: FilterProps["isps"] = [];
const NO_AREA: FilterProps["area"] = [];

function Notice({ children }: { children: ReactNode }) {
  return (
    <div className="absolute inset-0 z-20 grid place-items-center p-6">
      <div className="max-w-md rounded-3xl bg-background p-5 text-sm shadow-(--shadow-panel)">
        {children}
      </div>
    </div>
  );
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

/**
 * The legend, titled with the filter: across the foot of a narrow screen,
 * at the corner of a wide one. A touch screen aims above it (use-cell-aim.ts).
 */
const LegendCard = memo(function LegendCard({
  filter,
  ispNames,
  ...props
}: Omit<ComponentProps<typeof Legend>, "title" | "phrase"> & {
  filter: Filter;
  ispNames: readonly string[];
}) {
  const title =
    props.coloring.by === "best"
      ? describeBest(filter, ispNames)
      : describeFilter(filter, ispNames);
  return (
    <MapCard
      data-slot="legend-card"
      className="inset-x-3 bottom-8 lg:inset-x-auto lg:left-3 lg:w-88"
    >
      <Legend title={title} phrase={panelPhrase(filter, ispNames)} {...props} />
    </MapCard>
  );
});

/**
 * Word that the map's data can't be reached. While it's asked for again,
 * it says so, and goes once the API answers, the map coming in under it;
 * a failure that asking again won't fix leaves only the way to try again.
 */
function Unreachable({
  retrying,
  busy,
  onRetry,
}: {
  /** Whether it's still being asked for, by itself. */
  retrying: boolean;
  /** Whether it's being asked for right now. */
  busy: boolean;
  onRetry: () => void;
}) {
  return (
    <Notice>
      <div role="status" className="flex flex-col items-start gap-3">
        <p>
          {retrying
            ? "The map's data isn't reachable right now. It'll come back by itself as soon as it can."
            : "The map's data couldn't be loaded."}
        </p>
        <span className="flex items-center gap-3 text-muted-foreground">
          <Button size="sm" variant="outline" onClick={onRetry}>
            {retrying ? "Try again now" : "Try again"}
          </Button>
          {busy && (
            <>
              <Spinner className="size-4" />
              Trying again
            </>
          )}
        </span>
      </div>
    </Notice>
  );
}

/**
 * The map, once the live release is known, with a line along its top while
 * it loads; or word that its data can't be reached.
 */
function MapView({ app }: { app: App }) {
  const { vintage, picked, compare, compared, wide, panelOpen } = app;
  const busy = useMapBusy(app.mapRef, app.view !== null);
  const marks = pickedMarks(picked, compare);
  const room = useMemo(() => ({ wide, panelOpen }), [wide, panelOpen]);
  const lettered = useMemo(
    () =>
      compare.active ? { marks: compared, lit: compare.lit } : NOT_COMPARING,
    [compare.active, compared, compare.lit],
  );
  return (
    <>
      <LoadingLine busy={busy} />
      {vintage && (
        <CoverageMap
          mapRef={app.mapRef}
          tiles={tileUrl(vintage.id, app.filter)}
          coloring={app.coloring}
          onHover={app.hover.set}
          onCellClick={picked.pickCell}
          prefetchCell={picked.prefetchCell}
          onHomeClick={app.pickHome}
          onDoubleClick={app.zoomIn}
          selectedCell={marks.cell}
          marker={marks.marker}
          you={app.findMe.you}
          compared={lettered}
          initial={app.initial}
          onReady={app.onMapReady}
          onMoveStart={app.onMoveStart}
          onMoveEnd={app.onMoveEnd}
          onInView={app.setInView}
          focus={app.focus}
          room={room}
        />
      )}
      {!vintage && app.meta.failureCount > 0 && (
        <Unreachable
          retrying={!app.meta.isError}
          busy={app.meta.isFetching}
          onRetry={() => void app.meta.refetch()}
        />
      )}
    </>
  );
}

/** The panel for what's picked, or for the places compared, once the live release is known. */
function Panel({ app }: { app: App }) {
  const { vintage, filter, ispNames } = app;
  if (!vintage) return null;
  return (
    <SelectionPanel
      vintage={vintage.id}
      asOf={vintage.asOf}
      filter={filter}
      ispNames={ispNames}
      picked={app.picked}
      comparison={{
        compare: app.compare,
        compared: app.compared,
        waiting: app.waiting,
        show: app.showCompared,
      }}
    />
  );
}

/**
 * What the search card is given, the same from one drawing of the page to
 * the next until something in it changes, so the card, with its picker of
 * every provider, draws again only then.
 */
function useSearchCard(app: App): ComponentProps<typeof SearchCard> {
  const { search, filter, setFilter, ispNames, colorBy, setColorBy, reset } =
    app;
  const { locate } = app.findMe;
  const isps = app.isps.data ?? NO_ISPS;
  const area = app.area.data ?? NO_AREA;
  const finding = useMemo(
    () => ({ ...search, onLocate: locate }),
    [search, locate],
  );
  const filters = useMemo(
    () => ({
      filter,
      onChange: setFilter,
      isps,
      area,
      ispNames,
      colorBy,
      onColorBy: setColorBy,
      reset,
    }),
    [filter, setFilter, isps, area, ispNames, colorBy, setColorBy, reset],
  );
  return { search: finding, filters };
}

/**
 * Lays out the panel beside the map, and the map beside it (use-dock.ts).
 * It comes first in the page, so it does so before what the panel holds
 * measures itself, and before the camera keeps clear of the panel.
 */
function Dock(props: Parameters<typeof useDock>[0]) {
  useDock(props);
  return null;
}

/** The page: the map, the search, its filters, its legend, and the panel for what's picked. */
export function MapApp() {
  const app = useMapApp();
  const card = useSearchCard(app);
  const rootRef = useRef<HTMLDivElement>(null);
  const { filter, vintage, ispNames } = app;
  if (!MAPBOX_TOKEN) return <MissingToken />;
  return (
    // The map, with its cards over it, and on a wide screen the panel
    // beside it, which the map makes room for, keeping 40rem however wide
    // the panel grows. Nothing here scrolls as the panel slides past the
    // edge.
    <div
      ref={rootRef}
      className="absolute inset-0 overflow-clip [--dock:0rem] [--side:0rem]"
    >
      <Dock rootRef={rootRef} mapRef={app.mapRef} width={app.side} />
      <div className="absolute inset-y-0 right-0 left-0 isolate lg:right-[min(var(--dock),calc(100%-40rem))]">
        <MapView app={app} />
        <SearchCard {...card} />
        <MapToolbar
          mapRef={app.mapRef}
          ready={app.view !== null}
          wide={app.wide}
          panelOpen={app.panelOpen}
          find={app.findMe}
          shareUrl={app.shareUrl}
        />
        <LegendCard
          filter={filter}
          ispNames={ispNames}
          coloring={app.coloring}
          asOf={vintage?.asOf}
          hover={app.hover}
          streetZoom={(app.view?.zoom ?? 0) >= HOME_ZOOM}
          inView={app.inView}
          focus={app.focus}
          onFocus={app.setFocus}
          onShortcuts={app.keys.openHelp}
          onReset={app.reset.changed ? app.reset.onReset : undefined}
        />
      </div>
      <Panel app={app} />
      <ShortcutsDialog
        open={app.keys.helpOpen}
        onOpenChange={app.keys.setHelpOpen}
      />
    </div>
  );
}
