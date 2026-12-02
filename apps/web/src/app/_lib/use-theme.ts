"use client";

import { useLayoutEffect, useSyncExternalStore } from "react";
import { flushSync } from "react-dom";
import { nextSettle } from "./map-idle";
import { THEME_KEY } from "./theme-script";

/** What a visitor picked: one scheme, or whatever the system asks for. */
export type ThemeChoice = "light" | "dark" | "system";
export type Scheme = "light" | "dark";
type Theme = { choice: ThemeChoice; scheme: Scheme };

const DARK = "(prefers-color-scheme: dark)";
// A change of scheme recolors nearly everything at once, and every
// transition on a color would fire together and smear it. Transitions are
// off for the frame the new colors land in, except where an element keeps
// its own, like the switch's icon.
const NO_TRANSITIONS =
  "*:not([data-keeps-transitions]),*::before,*::after{transition:none !important}";
const SERVER: Theme = { choice: "system", scheme: "light" };

const listeners = new Set<() => void>();
let current: Theme | null = null;
// This page's choice, when the browser won't store one.
let unsaved: ThemeChoice | null = null;

function savedChoice(): ThemeChoice {
  if (unsaved) return unsaved;
  try {
    const value = localStorage.getItem(THEME_KEY);
    return value === "light" || value === "dark" ? value : "system";
  } catch {
    return "system";
  }
}

function schemeOf(choice: ThemeChoice): Scheme {
  if (choice !== "system") return choice;
  return window.matchMedia(DARK).matches ? "dark" : "light";
}

/** Sets <html>'s data-theme, which theme.css's tokens and dark: follow, with transitions held off. */
function paint(scheme: Scheme): void {
  const root = document.documentElement;
  if (root.dataset.theme === scheme) return;
  const style = document.createElement("style");
  style.append(document.createTextNode(NO_TRANSITIONS));
  document.head.append(style);
  root.dataset.theme = scheme;
  // Reading layout resolves the new colors while the override holds.
  const _flush = document.body.offsetHeight;
  requestAnimationFrame(() => {
    requestAnimationFrame(() => style.remove());
  });
}

/** Reads the choice again, repaints if the scheme moved, and tells whoever listens. */
function refresh(): void {
  const choice = savedChoice();
  const next: Theme = { choice, scheme: schemeOf(choice) };
  paint(next.scheme);
  if (current?.choice === next.choice && current.scheme === next.scheme) {
    return;
  }
  current = next;
  for (const listener of listeners) listener();
}

function snapshot(): Theme {
  if (!current) {
    const choice = savedChoice();
    current = { choice, scheme: schemeOf(choice) };
  }
  return current;
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Keeps a visitor's choice in this browser, and draws the page in it. */
export function chooseTheme(choice: ThemeChoice): void {
  try {
    if (choice === "system") localStorage.removeItem(THEME_KEY);
    else localStorage.setItem(THEME_KEY, choice);
    unsaved = null;
  } catch {
    unsaved = choice;
  }
  refresh();
}

// The longest a change of scheme waits for the new basemap before it shows.
const BASEMAP_WAIT_MS = 900;

/**
 * Chooses a scheme with the change spreading out in a circle from `from`,
 * the switch, once the map has drawn its new basemap, so the map changes
 * with the rest rather than after it. A choice that leaves the scheme as
 * it is, a browser without view transitions, and reduced motion change it
 * at once.
 */
export function chooseThemeFrom(
  choice: ThemeChoice,
  from: HTMLElement | null,
): void {
  const root = document.documentElement;
  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!from || still || root.dataset.theme === schemeOf(choice)) {
    chooseTheme(choice);
    return;
  }
  if (typeof document.startViewTransition !== "function") {
    chooseTheme(choice);
    return;
  }
  const box = from.getBoundingClientRect();
  const x = box.left + box.width / 2;
  const y = box.top + box.height / 2;
  const reach = Math.hypot(
    Math.max(x, innerWidth - x),
    Math.max(y, innerHeight - y),
  );
  root.style.setProperty("--reveal-x", `${x}px`);
  root.style.setProperty("--reveal-y", `${y}px`);
  root.style.setProperty("--reveal-r", `${reach}px`);
  root.classList.add("theme-reveal");
  const change = document.startViewTransition(async () => {
    flushSync(() => chooseTheme(choice));
    await nextSettle(BASEMAP_WAIT_MS);
  });
  void change.finished.finally(() => root.classList.remove("theme-reveal"));
}

/** The scheme chosen, and the one the page is drawn in. The server draws light. */
export function useTheme(): Theme {
  return useSyncExternalStore(subscribe, snapshot, () => SERVER);
}

/**
 * Keeps the page in the chosen scheme: after React's development remount
 * clears <html>'s attributes, when the system changes under "system", and
 * when another tab chooses.
 */
export function useThemeSync(): void {
  useLayoutEffect(() => {
    refresh();
    const media = window.matchMedia(DARK);
    const onStorage = (event: StorageEvent) => {
      if (event.key === THEME_KEY || event.key === null) refresh();
    };
    media.addEventListener("change", refresh);
    window.addEventListener("storage", onStorage);
    return () => {
      media.removeEventListener("change", refresh);
      window.removeEventListener("storage", onStorage);
    };
  }, []);
}
