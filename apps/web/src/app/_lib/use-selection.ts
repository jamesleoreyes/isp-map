"use client";

import type { Filter } from "@isp-map/core";
import { useQuery } from "@tanstack/react-query";
import { useCallback, useEffect, useState } from "react";
import { cellQuery } from "./api";
import { type Bounds, showPlace } from "./camera";
import { clearPlace } from "./clear-pan";
import { panelCover, roomsOver } from "./cover";
import type { Suggestion } from "./geocode";
import type { Move } from "./held-move";
import { pendingLookup } from "./pending-lookup";

/** What a panel is open for: an address someone picked, or a hexagon they clicked. */
export type Selection =
  | { kind: "place"; place: Suggestion }
  | { kind: "cell"; h3: string }
  | null;

/**
 * What's picked, and whether a cell's panel was already open when it was:
 * then the last cell's answer stays on screen while the new one loads.
 */
type Picked = { selection: Selection; fromCell: boolean };

const EMPTY_PICK: Picked = { selection: null, fromCell: false };

type Point = { lng: number; lat: number };

/** What's picked once a cell is clicked, or the map away from any, which closes a cell's panel. */
function pickedCell(current: Picked, h3: string | null): Picked {
  const wasCell = current.selection?.kind === "cell";
  if (h3) return { selection: { kind: "cell", h3 }, fromCell: wasCell };
  return wasCell ? EMPTY_PICK : current;
}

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

/**
 * A hexagon's own answer, while its panel is open. From a cell's panel,
 * the last cell's answer stays on screen while the next one loads.
 */
function useCellAnswer(
  vintage: string | undefined,
  filter: Filter,
  { selection, fromCell }: Picked,
) {
  const h3 = selection?.kind === "cell" ? selection.h3 : "";
  return useQuery({
    ...cellQuery(vintage ?? "", h3, filter),
    enabled: !!vintage && h3 !== "",
    placeholderData: (previous, query) =>
      fromCell || query?.queryKey[2] === h3 ? previous : undefined,
  });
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
 * The open panel's subject, and the cell's answer when it is a cell. The
 * last answer stays on screen while a changed filter or another cell loads,
 * but a panel opening anew starts from its loading state. What's picked is
 * kept clear of the panel, once it's drawn, and Escape closes it. A pick
 * still waiting on a lookup, such as a clicked house number's address, is
 * called off by any pick or close made before its answer comes.
 */
export function useSelection(
  vintage: string | undefined,
  filter: Filter,
  { wide, comparing, hold }: Camera,
) {
  const [picked, setPicked] = useState(EMPTY_PICK);
  const { selection } = picked;
  const [lookup] = useState(pendingLookup);
  const cancelPending = useCallback(() => {
    lookup.callOff();
    hold(null);
  }, [lookup, hold]);
  const cell = useCellAnswer(vintage, filter, picked);

  // A searched place is flown to, and a home picked on the map, already in
  // view, only kept clear of the panel. While places are compared, an
  // address joins them, and they're kept in view together
  // (use-fit-compared.ts).
  const pickPlace = useCallback(
    (place: Suggestion, { fly = true }: { fly?: boolean } = {}) => {
      cancelPending();
      const point: [number, number] = [place.lng, place.lat];
      if (fly && !(comparing && place.kind === "address")) {
        hold((map) => showPlace(map, place, panelCover(map, wide)));
      } else if (!comparing) {
        hold((map) => clearPlace(map, [point], roomsOver(map, wide)));
      }
      setPicked({
        selection: place.kind === "address" ? { kind: "place", place } : null,
        fromCell: false,
      });
    },
    [wide, cancelPending, comparing, hold],
  );
  // A clicked hexagon moves the map only if the panel or the cards would
  // hide it, and then by the least that shows it.
  const pickCell = useCallback(
    (picked: string | null, at?: Point, bounds: Bounds | null = null) => {
      cancelPending();
      if (picked && at && !comparing) {
        const corners: [number, number][] = bounds
          ? cornersOf(bounds)
          : [[at.lng, at.lat]];
        hold((map) => clearPlace(map, corners, roomsOver(map, wide)));
      }
      setPicked((current) => pickedCell(current, picked));
    },
    [wide, cancelPending, comparing, hold],
  );
  const close = useCallback(() => {
    cancelPending();
    setPicked(EMPTY_PICK);
  }, [cancelPending]);
  useEscapeCloses(selection !== null, close);

  return {
    selection,
    cell,
    pickPlace,
    pickCell,
    close,
    startLookup: lookup.start,
  };
}
