"use client";

import { useEffect, useRef } from "react";
import { PINS_MAX } from "../_lib/pins";
import type { CompareTable } from "../_lib/use-compare-table";
import type { Compared } from "../_lib/use-compared";
import { CompareGrid } from "./compare-grid";
import type { PanelData } from "./compare-pin";
import { CompareSlot, EmptyCompare } from "./compare-start";

type Props = {
  compared: readonly Compared[];
  data: PanelData;
  /** The places set out in rows, one to each provider. */
  table: CompareTable;
  /** The place a swap is aimed at, whose column dims. */
  aimed: string | null;
  onRemove: (key: string) => void;
  /** Picks a place out on the map while the pointer or focus is on its column, or none. */
  onLight: (key: string | null) => void;
};

/**
 * The places' heads, by their keys, and a place that joins the
 * comparison, or is swapped into it, scrolled into view: not the places
 * it opens with, so it opens at the first.
 */
function useJoinedInView(keys: readonly string[]) {
  const heads = useRef(new Map<string, HTMLElement>());
  const seen = useRef<ReadonlySet<string> | null>(null);
  useEffect(() => {
    const before = seen.current;
    seen.current = new Set(keys);
    const joined = before && keys.find((key) => !before.has(key));
    if (!joined) return;
    heads.current
      .get(joined)
      ?.scrollIntoView({ block: "nearest", inline: "nearest" });
  });
  return (key: string) => (head: HTMLDivElement) => {
    heads.current.set(key, head);
    return () => {
      heads.current.delete(key);
    };
  };
}

/**
 * The places compared side by side, in their letters' order: A first,
 * then B and C, each provider on one row across them, then the slot for
 * the next while there's room, as slim as it was before comparing. The
 * panel beside the map grows to the left as places join, the map making
 * room for it (dock.ts). Wider than the room the map leaves, the columns
 * narrow, then scroll sideways, and a place that joins, or is swapped in,
 * scrolls into view. A place's column under the pointer picks its place
 * out on the map.
 */
export function CompareColumns({
  compared,
  data,
  table,
  aimed,
  onRemove,
  onLight,
}: Props) {
  const headOf = useJoinedInView(compared.map((c) => c.pin.key));
  const room = compared.length < PINS_MAX;
  if (compared.length === 0) {
    return (
      // As wide as the panel, which is as wide as it'll be with a place in it.
      <div className="flex min-h-0 flex-1">
        <EmptyCompare tall />
      </div>
    );
  }
  return (
    <div className="-mx-3.5 flex min-h-0 flex-1 overflow-x-auto overscroll-x-contain">
      <CompareGrid
        compared={compared}
        data={data}
        table={table}
        aimed={aimed}
        onRemove={onRemove}
        onLight={onLight}
        headOf={headOf}
      />
      {room && (
        <div className="flex shrink-0 pe-3.5">
          <CompareSlot armed />
        </div>
      )}
    </div>
  );
}
