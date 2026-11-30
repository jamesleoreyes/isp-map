"use client";

import { useQuery } from "@tanstack/react-query";
import dynamic from "next/dynamic";
import { type ReactNode, useState } from "react";
import { ispsQuery, metaQuery, tileUrl } from "../_lib/api";
import { describeFilter } from "../_lib/describe";
import { MAPBOX_TOKEN } from "../_lib/settings";
import type { HoveredCell } from "../_lib/use-cell-hover";
import { useFilter } from "../_lib/use-filter";
import { FilterBar } from "./filter-bar";
import { Legend } from "./legend";

// Mapbox draws with WebGL, which only a browser has.
const CoverageMap = dynamic(
  () => import("./coverage-map").then((module) => module.CoverageMap),
  { ssr: false },
);

function Panel({
  className,
  children,
}: {
  className: string;
  children: ReactNode;
}) {
  return (
    <div
      className={`absolute z-10 rounded-xl border bg-background/95 p-3.5 shadow-lg backdrop-blur ${className}`}
    >
      {children}
    </div>
  );
}

function Notice({ children }: { children: ReactNode }) {
  return (
    <div className="absolute inset-0 z-20 grid place-items-center p-6">
      <div className="max-w-md rounded-xl border bg-background p-5 text-sm shadow-lg">
        {children}
      </div>
    </div>
  );
}

/** The page: the map, its filters and its legend. */
export function MapApp() {
  const [filter, setFilter] = useFilter();
  const [hovered, setHovered] = useState<HoveredCell | null>(null);
  const meta = useQuery(metaQuery);
  const vintage = meta.data?.vintage;
  const isps = useQuery({
    ...ispsQuery(vintage?.id ?? ""),
    enabled: !!vintage,
  });
  const isp = isps.data?.find((item) => item.slug === filter.isp);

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
        <CoverageMap tiles={tileUrl(vintage.id, filter)} onHover={setHovered} />
      )}
      {meta.isError && (
        <Notice>
          The map&apos;s data isn&apos;t reachable right now. Try again in a
          moment.
        </Notice>
      )}
      <Panel className="top-3 left-3 w-[min(30rem,calc(100%-1.5rem))]">
        <FilterBar
          filter={filter}
          onChange={setFilter}
          isps={isps.data ?? []}
        />
      </Panel>
      <Panel className="bottom-8 left-3 w-[min(22rem,calc(100%-1.5rem))]">
        <Legend
          title={describeFilter(filter, isp?.name)}
          asOf={vintage?.asOf}
          hovered={hovered}
        />
      </Panel>
    </>
  );
}
