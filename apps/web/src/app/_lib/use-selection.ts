"use client";

import type { Filter } from "@isp-map/core";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useState } from "react";
import { cellQuery } from "./api";
import { type Bounds, showPlace } from "./camera";
import { cellPrefetchFor } from "./cell-prefetch";
import { clearPlace } from "./clear-pan";
import { panelCover, roomsOver } from "./cover";
import type { Suggestion } from "./geocode";
import type { Move } from "./held-move";
import { pendingLookup } from "./pending-lookup";
import type { ClickHandlers } from "./use-map-click";
import { countPrefetch } from "./visits";

export type TileCounts = { tiles: string; homes: number; matched: number };

/** The tile attached to a pick is only evidence for the release and filter that drew it. */
export type Selection =
  | { kind: "place"; place: Suggestion }
  | { kind: "cell"; h3: string; tile?: TileCounts }
  | null;

/** A box's corners, as [longitude, latitude]. */
function cornersOf([[west, south], [east, north]]: Bounds): [number, number][] {
  return [
    [west, south],
    [east, south],
    [east, north],
    [west, north],
  ];
}

/**
 * How the camera takes a pick: whether the screen is wide, whether places
 * are being compared, which a pick joins, and how to hold a move until the
 * panel the pick opens is drawn, so it can be measured (held-move.ts).
 */
type Camera = {
  wide: boolean;
  comparing: boolean;
  hold: (move: Move | null) => void;
};

function moveToPlace(
  place: Suggestion,
  fly: boolean,
  { comparing, wide, hold }: Camera,
) {
  if (fly && !(comparing && place.kind === "address")) {
    hold((map) => showPlace(map, place, panelCover(map, wide)));
  } else if (!comparing) {
    hold((map) =>
      clearPlace(map, [[place.lng, place.lat]], roomsOver(map, wide)),
    );
  }
}

function useCellRequests(
  vintage: string | undefined,
  filter: Filter,
  selection: Selection,
) {
  const h3 = selection?.kind === "cell" ? selection.h3 : "";
  const client = useQueryClient();
  const prefetch = cellPrefetchFor(client, countPrefetch);
  const prefetchCell = useCallback(
    (id: string) => {
      if (vintage) void prefetch.start(cellQuery(vintage, id, filter));
    },
    [prefetch, vintage, filter],
  );
  const selectCell = useCallback(
    (id: string) => {
      if (vintage) prefetch.select(cellQuery(vintage, id, filter));
    },
    [prefetch, vintage, filter],
  );
  const cell = useQuery({
    ...cellQuery(vintage ?? "", h3, filter),
    enabled: !!vintage && !!h3,
  });
  return { cell, prefetchCell, selectCell };
}

/** While a panel is open, Escape closes it, unless something inside already took the key. */
function useEscapeCloses(open: boolean, close: () => void) {
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !event.defaultPrevented) close();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, close]);
}

/**
 * The open panel's subject, and the cell's answer when it is a cell. What's picked is
 * kept clear of the panel, once it's drawn, and Escape closes it. A pick
 * still waiting on a lookup, such as a clicked house number's address, is
 * called off by any pick or close made before its answer comes.
 */
export function useSelection(
  vintage: string | undefined,
  filter: Filter,
  { wide, comparing, hold }: Camera,
) {
  const [selection, setSelection] = useState<Selection>(null);
  const [lookup] = useState(pendingLookup);
  const cancelPending = useCallback(() => {
    lookup.callOff();
    hold(null);
  }, [lookup, hold]);
  const requests = useCellRequests(vintage, filter, selection);
  const { selectCell } = requests;

  // A searched place is flown to, and a home picked on the map, already in
  // view, only kept clear of the panel. While places are compared, an
  // address joins them, and they're kept in view together
  // (use-fit-compared.ts).
  const pickPlace = useCallback(
    (place: Suggestion, { fly = true }: { fly?: boolean } = {}) => {
      cancelPending();
      moveToPlace(place, fly, { comparing, wide, hold });
      setSelection(place.kind === "address" ? { kind: "place", place } : null);
    },
    [wide, cancelPending, comparing, hold],
  );
  // A clicked hexagon moves the map only if the panel or the cards would
  // hide it, and then by the least that shows it.
  const pickCell = useCallback<ClickHandlers["onCellClick"]>(
    (picked, at, bounds) => {
      cancelPending();
      if (picked && !comparing) {
        const corners: [number, number][] = bounds
          ? cornersOf(bounds)
          : [[at.lng, at.lat]];
        hold((map) => clearPlace(map, corners, roomsOver(map, wide)));
      }
      if (picked) {
        selectCell(picked.h3);
        setSelection({ kind: "cell", h3: picked.h3, tile: picked });
      } else {
        setSelection((current) => (current?.kind === "cell" ? null : current));
      }
    },
    [wide, cancelPending, comparing, hold, selectCell],
  );
  const close = useCallback(() => {
    cancelPending();
    setSelection(null);
  }, [cancelPending]);
  useEscapeCloses(selection !== null, close);

  return {
    selection,
    cell: requests.cell,
    prefetchCell: requests.prefetchCell,
    pickPlace,
    pickCell,
    close,
    startLookup: lookup.start,
  };
}
