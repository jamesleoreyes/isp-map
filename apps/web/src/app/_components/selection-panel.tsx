"use client";

import type { Filter } from "@isp-map/core";
import type { CellAnswer } from "@isp-map/validation";
import { type ReactNode, useEffect, useState } from "react";
import type { Compare } from "../_lib/compare";
import { pinOf } from "../_lib/pins";
import type { Compared } from "../_lib/use-compared";
import { ROOMY, useMediaQuery, WIDE } from "../_lib/use-media-query";
import type { Selection, useSelection } from "../_lib/use-selection";
import { CellPanel } from "./cell-panel";
import { CompareBar, CompareSlot } from "./compare-start";
import { CompareView } from "./compare-view";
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

/**
 * Whether what's closing is still on screen: until its exit, `ms` long,
 * has played. Opening shows it at once.
 */
function useLeaving(open: boolean, ms: number): boolean {
  const [present, setPresent] = useState(open);
  if (open && !present) setPresent(true);
  useEffect(() => {
    if (open) return;
    const timer = setTimeout(() => setPresent(false), ms);
    return () => clearTimeout(timer);
  }, [open, ms]);
  return present;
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
type Room = { wide: boolean; roomy: boolean };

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
 * What's picked, with the slot that starts comparing it with other places:
 * after it on a wide screen, where the next place will go, and at the top
 * of the sheet on a narrow one.
 */
function WithCompareSlot({
  wide,
  onStart,
  children,
}: {
  wide: boolean;
  onStart: () => void;
  children: ReactNode;
}) {
  if (!wide) {
    return (
      <div className="flex min-h-0 flex-1 flex-col gap-3">
        <CompareBar onStart={onStart} />
        {children}
      </div>
    );
  }
  // The panel keeps the width it has on its own: a w-96 card's, less its
  // padding. Comparing it puts its place and the slot just where they are.
  return (
    <div className="flex min-h-0 flex-1 gap-3.5">
      <div className="flex min-h-0 w-[22.25rem] flex-col">{children}</div>
      <CompareSlot armed={false} onStart={onStart} />
    </div>
  );
}

/** What the panel holds now: the places compared, or what's picked. */
function PanelBody({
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
        roomy={room.wide && room.roomy}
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
    <WithCompareSlot wide={room.wide} onStart={compare.start}>
      <SelectionBody {...props} shown={shown} />
    </WithCompareSlot>
  );
}

/** How the side panel lays out what it holds, for its width. */
function layoutOf(comparing: boolean, roomy: boolean) {
  if (!comparing) return "single";
  return roomy ? "columns" : "tabs";
}

/**
 * The panel for what's picked, or for the places compared: beside the map
 * on a wide screen, where comparing sets the places side by side, or in
 * tabs where there isn't room, and in a sheet at its foot on a narrow one,
 * in tabs. Closing it ends any comparing too.
 */
export function SelectionPanel(props: PanelProps) {
  const wide = useMediaQuery(WIDE);
  const roomy = useMediaQuery(ROOMY);
  const shown = useShown(props.picked);
  const { compare } = props.comparison;
  const open = props.picked.selection !== null || compare.active;
  const present = useLeaving(open, 150);
  const close = () => {
    compare.finish();
    props.picked.close();
  };
  const body = (
    <PanelBody
      props={props}
      shown={shown}
      room={{ wide, roomy }}
      close={close}
    />
  );
  if (!wide) {
    return (
      <SelectionSheet
        label={compare.active ? "Compare places" : labelOf(shown)}
        open={open}
        onClose={close}
      >
        {body}
      </SelectionSheet>
    );
  }
  if (!present) return null;
  return (
    // It eases in when it opens, and out, faster and by less, as it closes;
    // picking something else only changes what it holds. It stops short of
    // the map's controls in the corner below it: 0.75rem above, their
    // 2.75rem, and the 2rem they stand off the foot. It's as wide as what
    // it holds, the places compared side by side growing it toward the
    // search card, as far as leaves the map a strip between; their tabs
    // keep it as wide as a panel. Side by side, it stops at about two
    // thirds of the way down, so the map stays in reach below it to pick
    // the next place from, and each place's panel scrolls.
    <MapCard
      data-slot="side-panel"
      data-open={open}
      data-layout={layoutOf(compare.active, roomy)}
      inert={!open}
      className="top-3 right-3 z-20 flex max-h-[calc(100%-6.25rem)] max-w-[calc(100%-33rem)] flex-col transition-[opacity,translate] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] starting:opacity-0 data-[layout=columns]:max-h-[min(calc(100%-6.25rem),62%)] data-[layout=columns]:min-w-96 data-[layout=tabs]:w-96 data-[open=false]:opacity-0 data-[open=false]:duration-150 motion-safe:starting:translate-y-2 motion-safe:data-[open=false]:translate-y-1"
    >
      {body}
    </MapCard>
  );
}
