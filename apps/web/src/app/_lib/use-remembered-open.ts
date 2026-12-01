"use client";

import { useCallback, useState } from "react";

function stored(key: string): boolean | null {
  try {
    const value = localStorage.getItem(key);
    return value === "open" ? true : value === "closed" ? false : null;
  } catch {
    return null;
  }
}

function store(key: string, open: boolean | null): void {
  try {
    if (open === null) localStorage.removeItem(key);
    else localStorage.setItem(key, open ? "open" : "closed");
  } catch {
    // A browser that won't store it keeps the choice for this page only.
  }
}

/**
 * Whether a panel's section is open, as this browser last left it: as
 * `initial` says until someone toggles it, and as they left it after, in
 * every panel that has it, until they toggle it back.
 */
function useRememberedOpen(key: string, initial: boolean) {
  const [open, setOpen] = useState(() => stored(key) ?? initial);
  const change = useCallback(
    (next: boolean) => {
      setOpen(next);
      store(key, next === initial ? null : next);
    },
    [key, initial],
  );
  return [open, change] as const;
}

/** Whether a panel's satellite offers show: they do until someone closes them, in either panel. */
export function useSatelliteOpen() {
  return useRememberedOpen("satellite-offers", true);
}
