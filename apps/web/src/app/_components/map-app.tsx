"use client";

import type { Filter } from "@isp-map/core";
import { Button } from "@isp-map/ui/components/button";
import { Spinner } from "@isp-map/ui/components/spinner";
import dynamic from "next/dynamic";
import type { ComponentProps, ReactNode } from "react";
import { tileUrl } from "../_lib/api";
import { describeBest, describeFilter, panelPhrase } from "../_lib/describe";
import { HOME_ZOOM } from "../_lib/homes";
import { MAPBOX_TOKEN } from "../_lib/settings";
import type { Compared } from "../_lib/use-compared";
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
function LegendCard({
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
}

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
  const { vintage, picked } = app;
  const busy = useMapBusy(app.mapRef, app.view !== null);
  const marks = pickedMarks(picked, app.compare);
  return (
    <>
      <LoadingLine busy={busy} />
      {vintage && (
        <CoverageMap
          mapRef={app.mapRef}
          tiles={tileUrl(vintage.id, app.filter)}
          coloring={app.coloring}
          onHover={app.setHovered}
          onCellClick={picked.pickCell}
          onHomeClick={app.pickHome}
          onDoubleClick={app.zoomIn}
          selectedCell={marks.cell}
          marker={marks.marker}
          you={app.findMe.you}
          compared={
            app.compare.active
              ? { marks: app.compared, lit: app.compare.lit }
              : NOT_COMPARING
          }
          initial={app.initial}
          onMoveEnd={app.onMoveEnd}
          onInView={app.setInView}
          focus={app.focus}
          room={{ wide: app.wide, panelOpen: app.panelOpen }}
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

/** The page: the map, the search, its filters, its legend, and the panel for what's picked. */
export function MapApp() {
  const app = useMapApp();
  const { filter, vintage, ispNames } = app;
  if (!MAPBOX_TOKEN) return <MissingToken />;
  return (
    <>
      <MapView app={app} />
      <SearchCard
        search={{ ...app.search, onLocate: app.findMe.locate }}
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
        panelOpen={app.panelOpen}
        find={app.findMe}
      />
      <LegendCard
        filter={filter}
        ispNames={ispNames}
        coloring={app.coloring}
        asOf={vintage?.asOf}
        hovered={app.hovered}
        streetZoom={(app.view?.zoom ?? 0) >= HOME_ZOOM}
        inView={app.inView}
        focus={app.focus}
        onFocus={app.setFocus}
        onShortcuts={() => app.keys.setHelpOpen(true)}
        onReset={app.reset.changed ? app.reset.onReset : undefined}
      />
      <Panel app={app} />
      <ShortcutsDialog
        open={app.keys.helpOpen}
        onOpenChange={app.keys.setHelpOpen}
      />
    </>
  );
}
