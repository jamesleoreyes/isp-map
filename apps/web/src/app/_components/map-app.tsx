"use client";

import type { Filter } from "@isp-map/core";
import dynamic from "next/dynamic";
import type { ComponentProps, ReactNode } from "react";
import { tileUrl } from "../_lib/api";
import { describeBest, describeFilter } from "../_lib/describe";
import { HOME_ZOOM } from "../_lib/homes";
import { MAPBOX_TOKEN } from "../_lib/settings";
import { type App, selectedBoundary, useMapApp } from "../_lib/use-map-app";
import { Legend } from "./legend";
import { MapCard } from "./map-card";
import { MapToolbar } from "./map-toolbar";
import { SearchCard } from "./search-card";
import { SelectionPanel } from "./selection-panel";
import { ShortcutsDialog } from "./shortcuts-dialog";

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
          you={app.findMe.you}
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
        panelOpen={app.picked.selection !== null}
        find={app.findMe}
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
      <ShortcutsDialog
        open={app.keys.helpOpen}
        onOpenChange={app.keys.setHelpOpen}
      />
    </>
  );
}
