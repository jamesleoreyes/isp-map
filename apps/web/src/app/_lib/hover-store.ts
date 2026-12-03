import { useSyncExternalStore } from "react";
import { sameCell } from "./aim.ts";
import type { HoveredCell } from "./use-cell-hover";

/**
 * The hexagon under the pointer, or the one a touch screen aims at, kept
 * outside React's state. The map tells it on every move, and only what
 * reads it, the legend's marker and line, draws again, and only when the
 * hexagon or what it says has changed. The page itself never does.
 */
export type HoverStore = {
  get: () => HoveredCell | null;
  set: (cell: HoveredCell | null) => void;
  subscribe: (listener: () => void) => () => void;
};

export function createHoverStore(): HoverStore {
  let current: HoveredCell | null = null;
  const listeners = new Set<() => void>();
  return {
    get: () => current,
    set: (cell) => {
      if (sameCell(current, cell)) return;
      current = cell;
      for (const listener of listeners) listener();
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

// The server draws the page with nothing hovered.
const NOTHING = () => null;

/** The hexagon the store holds, drawn again whenever it changes. */
export function useHovered(store: HoverStore): HoveredCell | null {
  return useSyncExternalStore(store.subscribe, store.get, NOTHING);
}
