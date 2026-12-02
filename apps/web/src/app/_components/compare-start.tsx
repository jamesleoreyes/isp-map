"use client";

import { Button } from "@isp-map/ui/components/button";
import { cn } from "@isp-map/ui/lib/utils";
import { PlusIcon, SearchIcon } from "lucide-react";
import { PINS_MAX } from "../_lib/pins";
import { SEARCH_ID } from "../_lib/use-page-keys";
import { Letter } from "./letter";
import { Tip } from "./tip";

/*
 * The way into comparing, and where the next place to compare goes: a
 * dashed "plus" slot, beside the panel on a wide screen and at the top of
 * the sheet on a narrow one. Before comparing, it starts it; while there's
 * room, it's where the next place goes, picked from the map or found by
 * searching. Beside the panel it's a slim strip, its label running up it,
 * so it never squeezes its words into the room the panels leave.
 */

const SLOT =
  "rounded-lg border border-dashed outline-none duration-150 ease-out focus-visible:ring-2 focus-visible:ring-ring";
const IDLE =
  "border-info/30 bg-info/4 text-muted-foreground hover:border-info/60 hover:bg-info/8 hover:text-foreground";
const ARMED = "border-info/50 bg-info/7 text-foreground";
const ARMED_HOVER = "hover:border-info/70 hover:bg-info/10";

function PlusTile({ small = false }: { small?: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={
        small
          ? "grid size-6 shrink-0 place-items-center rounded-md bg-info/12 text-info"
          : "grid size-9 shrink-0 place-items-center rounded-lg bg-info/12 text-info"
      }
    >
      <PlusIcon className={small ? "size-4" : "size-5"} />
    </span>
  );
}

const focusSearch = () => document.getElementById(SEARCH_ID)?.focus();

/**
 * Beside a wide screen's panel, the slot as a slim strip: before comparing,
 * it starts comparing what the panel shows with other places; while there's
 * room for another, it's where that place goes, and takes you to the
 * search, the other way to it than the map.
 */
export function CompareSlot({
  armed,
  onStart,
}: {
  armed: boolean;
  /** What starts comparing, before it's begun. */
  onStart?: () => void;
}) {
  return (
    <Tip
      label={
        armed
          ? "Click a hexagon on the map, or search for an address"
          : "Compare with other places"
      }
      side="left"
    >
      <button
        type="button"
        aria-label={
          armed
            ? "Add a place: search for an address, or click a hexagon on the map"
            : "Compare this place with others"
        }
        onClick={armed ? focusSearch : onStart}
        className={cn(
          "group flex w-12 shrink-0 flex-col items-center justify-center gap-3 transition-[background-color,border-color,color]",
          SLOT,
          armed ? [ARMED, ARMED_HOVER] : IDLE,
        )}
      >
        <span className="transition-[scale] duration-150 ease-out group-active:scale-[0.96]">
          <PlusTile />
        </span>
        <span className="rotate-180 whitespace-nowrap font-medium text-xs [writing-mode:vertical-rl]">
          {armed ? "Add a place" : "Compare"}
        </span>
      </button>
    </Tip>
  );
}

/** At the top of a narrow screen's sheet: a bar that starts comparing what it shows with other places. */
export function CompareBar({ onStart }: { onStart: () => void }) {
  return (
    <button
      type="button"
      onClick={onStart}
      className={cn(
        "flex h-11 w-full shrink-0 items-center justify-center gap-2 font-medium text-sm transition-[background-color,border-color,color,scale] active:scale-[0.98]",
        SLOT,
        IDLE,
      )}
    >
      <PlusTile small />
      Compare with another place
    </button>
  );
}

/** Over the places compared in tabs: where the next one goes, and the two ways to it. */
export function AddBar({ letter }: { letter: string }) {
  return (
    <div
      className={cn(
        "flex min-h-11 shrink-0 items-center gap-2.5 py-1.5 ps-2.5 pe-1.5",
        SLOT,
        ARMED,
      )}
    >
      <Letter letter={letter} next />
      <p className="min-w-0 flex-1 text-xs leading-4">
        <span className="font-medium">
          <span className="sr-only">{letter}: </span>Add a place:
        </span>{" "}
        <span className="text-muted-foreground">
          <span className="pointer-coarse:hidden">click</span>
          <span className="hidden pointer-coarse:inline">tap</span> a hexagon,
          or search
        </span>
      </p>
      <Button size="xs" variant="outline" onClick={focusSearch}>
        <SearchIcon aria-hidden="true" />
        Search
      </Button>
    </div>
  );
}

/**
 * The comparison with no places in it, before the first is picked or once
 * the last is taken out: a slot as wide as a panel, so its words have room,
 * with the two ways to pick a place. Beside the map it stands as tall as a
 * panel would; in tabs, as tall as it needs.
 */
export function EmptyCompare({ tall = false }: { tall?: boolean }) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center gap-3 px-6 py-8 text-center transition-opacity duration-200 ease-out starting:opacity-0",
        SLOT,
        ARMED,
        tall && "min-h-72 flex-1",
      )}
    >
      <PlusTile />
      <div className="flex max-w-64 flex-col gap-1">
        <p className="font-medium text-sm">Pick places to compare</p>
        <p className="text-balance text-muted-foreground text-xs leading-4">
          <span className="pointer-coarse:hidden">Click</span>
          <span className="hidden pointer-coarse:inline">Tap</span> a hexagon on
          the map, or search for an address. Each place you pick joins here, up
          to {PINS_MAX}.
        </p>
      </div>
      <Button size="sm" variant="outline" onClick={focusSearch}>
        <SearchIcon aria-hidden="true" />
        Search for an address
      </Button>
    </div>
  );
}
