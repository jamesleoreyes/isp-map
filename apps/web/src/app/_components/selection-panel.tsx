"use client";

import type { Filter } from "@isp-map/core";
import type { useSelection } from "../_lib/use-selection";
import { CellPanel } from "./cell-panel";
import { MapCard } from "./map-card";
import { PlacePanel } from "./place-panel";

/** The panel for what's picked: beside the map on wide screens, over its foot on narrow ones. */
export function SelectionPanel({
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
    <MapCard className="inset-x-3 bottom-3 z-20 flex max-h-[55%] flex-col transition-[opacity,translate] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] starting:opacity-0 motion-safe:starting:translate-y-2 lg:inset-x-auto lg:top-3 lg:right-3 lg:bottom-auto lg:max-h-[calc(100%-1.5rem)] lg:w-96">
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
    </MapCard>
  );
}
