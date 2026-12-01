"use client";

import type { Filter } from "@isp-map/core";
import type { CellAnswer } from "@isp-map/validation";
import { useState } from "react";
import { useMediaQuery, WIDE } from "../_lib/use-media-query";
import type { Selection, useSelection } from "../_lib/use-selection";
import { CellPanel } from "./cell-panel";
import { MapCard } from "./map-card";
import { PlacePanel } from "./place-panel";
import { SelectionSheet } from "./selection-sheet";

type Picked = ReturnType<typeof useSelection>;
type Shown = {
  selection: NonNullable<Selection>;
  answer: CellAnswer | undefined;
};

/**
 * What's picked and the cell's answer, kept once the panel closes, so a
 * sheet sliding away still shows what it held.
 */
function useShown(picked: Picked): Shown | null {
  const { selection, cell } = picked;
  const [last, setLast] = useState<Shown | null>(null);
  if (
    selection &&
    (last?.selection !== selection || last.answer !== cell.data)
  ) {
    setLast({ selection, answer: cell.data });
  }
  return selection ? { selection, answer: cell.data } : last;
}

function labelOf(shown: Shown | null): string {
  if (shown?.selection.kind === "place") return shown.selection.place.name;
  return "This area";
}

type PanelProps = {
  vintage: string;
  asOf: string;
  filter: Filter;
  ispNames: readonly string[];
  picked: Picked;
};

/** What the panel holds: an address's offers, or a hexagon's homes and ISPs. */
function SelectionBody({
  shown,
  vintage,
  asOf,
  filter,
  ispNames,
  picked,
}: PanelProps & { shown: Shown }) {
  const { selection, answer } = shown;
  return selection.kind === "place" ? (
    <PlacePanel
      key={selection.place.id}
      vintage={vintage}
      place={selection.place}
      filter={filter}
      asOf={asOf}
      onClose={picked.close}
    />
  ) : (
    <CellPanel
      vintage={vintage}
      answer={answer}
      stale={picked.cell.isPlaceholderData}
      failed={picked.cell.isError}
      filter={filter}
      ispNames={ispNames}
      asOf={asOf}
      onClose={picked.close}
    />
  );
}

/** The panel for what's picked: beside the map on a wide screen, in a sheet at its foot on a narrow one. */
export function SelectionPanel(props: PanelProps) {
  const wide = useMediaQuery(WIDE);
  const shown = useShown(props.picked);
  const open = props.picked.selection !== null;
  const body = shown && <SelectionBody {...props} shown={shown} />;
  if (!wide) {
    return (
      <SelectionSheet
        label={labelOf(shown)}
        open={open}
        onClose={props.picked.close}
      >
        {body}
      </SelectionSheet>
    );
  }
  if (!open) return null;
  return (
    // It eases in when it opens; picking something else only changes what it
    // holds. It stops short of the map's controls in the corner below it:
    // 0.75rem above, their 2.75rem, and the 2rem they stand off the foot.
    <MapCard className="top-3 right-3 z-20 flex max-h-[calc(100%-6.25rem)] w-96 flex-col transition-[opacity,translate] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] starting:opacity-0 motion-safe:starting:translate-y-2">
      {body}
    </MapCard>
  );
}
