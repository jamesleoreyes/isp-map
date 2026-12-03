"use client";

import {
  type RefObject,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import type { MapRef } from "react-map-gl/mapbox";
import { zoomStep } from "./camera";
import { panelCover } from "./cover";

/** The id of the search box, which "/" puts the cursor in. */
export const SEARCH_ID = "place-search";

/** What the search box is sent to take the cursor and open its list. */
export const OPEN_SEARCH = "isp-map:open-search";

/**
 * Puts the cursor in the search box with its list open, as a click on it
 * does: the way "/" and the compare slot reach it from elsewhere on the
 * page, where the open list shows where the cursor went.
 */
export function openSearch() {
  document.getElementById(SEARCH_ID)?.dispatchEvent(new Event(OPEN_SEARCH));
}

/** The page's keys and what each does, as the list of shortcuts shows them. */
export const SHORTCUTS: readonly { keys: readonly string[]; does: string }[] = [
  { keys: ["/"], does: "Search for a place" },
  { keys: ["+"], does: "Zoom in" },
  { keys: ["−"], does: "Zoom out" },
  { keys: ["L"], does: "Show where I am" },
  { keys: ["Esc"], does: "Close the panel" },
  { keys: ["?"], does: "Show these shortcuts" },
];

/**
 * Whether a key press belongs to something else: a field being typed in, a
 * dialog or list that takes keys, or a press with a modifier, which is the
 * browser's. The map takes its own keys while it has the focus, its zoom
 * among them.
 */
function forSomethingElse(event: KeyboardEvent): boolean {
  if (
    event.defaultPrevented ||
    event.metaKey ||
    event.ctrlKey ||
    event.altKey
  ) {
    return true;
  }
  const target = event.target instanceof HTMLElement ? event.target : null;
  if (!target) return false;
  return (
    target.isContentEditable ||
    target.closest(
      "input, textarea, select, [role=dialog], [role=listbox], [role=menu]",
    ) !== null
  );
}

type Actions = {
  zoom: (step: 1 | -1, event: KeyboardEvent) => void;
  locate: () => void;
  help: () => void;
};

/** What a key does on the page, or null for a key it leaves alone. */
function actionFor(event: KeyboardEvent, act: Actions): (() => void) | null {
  const onMap =
    event.target instanceof Element
      ? event.target.closest(".mapboxgl-canvas-container") !== null
      : false;
  switch (event.key) {
    case "/":
      return openSearch;
    case "+":
    case "=":
      return onMap ? null : () => act.zoom(1, event);
    case "-":
    case "_":
      return onMap ? null : () => act.zoom(-1, event);
    case "l":
    case "L":
      return act.locate;
    case "?":
      return act.help;
    default:
      return null;
  }
}

/**
 * The page's keyboard shortcuts, wherever the focus is but a field: "/"
 * to search, + and − to zoom, L to find where you are, and ? for a list
 * of them. A zoom from the keyboard is a move made by hand, so the page's
 * address follows it. Escape closes a panel already (use-selection.ts).
 */
export function usePageKeys({
  mapRef,
  wide,
  panelOpen,
  locate,
}: {
  mapRef: RefObject<MapRef | null>;
  wide: boolean;
  panelOpen: boolean;
  locate: () => void;
}) {
  const [helpOpen, setHelpOpen] = useState(false);
  const openHelp = useCallback(() => setHelpOpen(true), []);
  const actions = useRef<Actions | null>(null);
  actions.current = {
    zoom: (step, event) => {
      const map = mapRef.current;
      if (!map) return;
      const cover = panelCover(map, wide, panelOpen);
      zoomStep(map, cover, step, { originalEvent: event });
    },
    locate,
    help: openHelp,
  };
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (!actions.current || forSomethingElse(event)) return;
      const action = actionFor(event, actions.current);
      if (!action) return;
      event.preventDefault();
      action();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  return { helpOpen, setHelpOpen, openHelp };
}
