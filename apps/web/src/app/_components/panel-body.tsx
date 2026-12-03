"use client";

import type { Filter } from "@isp-map/core";
import type { ReactNode } from "react";
import type { Compare } from "../_lib/compare";
import { pinOf } from "../_lib/pins";
import type { Compared } from "../_lib/use-compared";
import type { Shown } from "../_lib/use-leaving";
import type { useSelection } from "../_lib/use-selection";
import { CellPanel } from "./cell-panel";
import { CompareBar, CompareSlot } from "./compare-start";
import { CompareView } from "./compare-view";
import { PlacePanel } from "./place-panel";

export type PanelProps = {
  vintage: string;
  asOf: string;
  filter: Filter;
  ispNames: readonly string[];
  picked: ReturnType<typeof useSelection>;
  /** The places compared, which the panel shows side by side while comparing. */
  comparison: {
    compare: Compare;
    compared: readonly Compared[];
    /** A place picked while the comparison was full, waiting to be swapped in. */
    waiting: Compared | null;
    /** Brings a place compared wholly into view on the map, if it isn't. */
    show: (key: string) => void;
  };
};

/** Where the panel is: beside the map with room for places side by side, beside it without, or in a sheet. */
export type Room = { wide: boolean; roomy: boolean };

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
  return (
    <>
      {selection.kind === "place" ? (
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
      )}
    </>
  );
}

/**
 * What's picked, with the way to start comparing it with other places:
 * beside it, as the slot where the next place will go, where there's room
 * to set places side by side, and on top of it, as a bar, where there
 * isn't, so starting never changes the panel's width (side-width.ts).
 */
function WithCompareSlot({
  beside,
  onStart,
  children,
}: {
  beside: boolean;
  onStart: () => void;
  children: ReactNode;
}) {
  if (!beside) {
    return (
      <div className="flex min-h-0 flex-1 flex-col gap-3">
        <CompareBar onStart={onStart} />
        {children}
      </div>
    );
  }
  // What's picked keeps a place's width, less the panel's padding, so
  // comparing it puts its place and the slot just where they are.
  return (
    <div className="flex min-h-0 flex-1 gap-3.5">
      <div className="flex min-h-0 w-[22.25rem] flex-col">{children}</div>
      <CompareSlot armed={false} onStart={onStart} />
    </div>
  );
}

/** What the panel holds now: the places compared, or what's picked. */
export function PanelBody({
  props,
  shown,
  room,
  close,
}: {
  props: PanelProps;
  shown: Shown | null;
  room: Room;
  close: () => void;
}) {
  const { compare, compared, waiting, show } = props.comparison;
  const { selection, close: letGo } = props.picked;
  const roomy = room.wide && room.roomy;
  if (compare.active) {
    // Taking out what's picked lets go of it on the map too, and keeping
    // the places as they are lets go of the one that waited.
    const remove = (key: string) => {
      compare.remove(key);
      if (selection && pinOf(selection).key === key) letGo();
    };
    const { vintage, asOf, filter, ispNames } = props;
    return (
      <CompareView
        compared={compared}
        waiting={waiting}
        data={{ vintage, asOf, filter, ispNames }}
        roomy={roomy}
        sheet={!room.wide}
        onRemove={remove}
        onLight={compare.light}
        onShow={show}
        onSwap={compare.swap}
        onKeep={letGo}
        onDone={compare.finish}
        onClose={close}
      />
    );
  }
  if (!shown) return null;
  return (
    <WithCompareSlot beside={roomy} onStart={compare.start}>
      <SelectionBody {...props} shown={shown} />
    </WithCompareSlot>
  );
}
