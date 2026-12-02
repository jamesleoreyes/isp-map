"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { addPin, type Pin, pinOf, removePin, swapPin } from "./pins";
import type { Selection } from "./use-selection";

/**
 * Comparing places, in the panel. It starts from what the panel is open
 * for, and from then each place picked, a hexagon clicked or an address
 * found, joins the comparison rather than taking the panel's place, up to
 * PINS_MAX. Once it's full, a place picked waits, and the panel offers to
 * swap it in for one of the others; picking another changes which waits,
 * and taking one out makes room for it. Taking out the last leaves it
 * empty, waiting for the next place picked. The places are kept in the
 * page's memory only, as what's picked is. One place at a time can be
 * picked out on the map, lit: the one being looked at. Escape ends it, as
 * it closes a panel.
 */
export function useCompare(
  selection: Selection,
  [active, setActive]: [boolean, (active: boolean) => void],
) {
  const [pins, setPins] = useState<readonly Pin[]>([]);
  const [waiting, setWaiting] = useState<Pin | null>(null);
  // The place picked out on the map: the one whose tab is open, or whose
  // panel the pointer is over.
  const [lit, light] = useState<string | null>(null);
  const kept = useRef(pins);
  const keep = useCallback((next: readonly Pin[]) => {
    kept.current = next;
    setPins(next);
  }, []);
  useEffect(() => {
    if (!active) return;
    const pin = selection ? pinOf(selection) : null;
    const next = pin ? addPin(kept.current, pin) : null;
    setWaiting(next?.full ? pin : null);
    if (next && next.pins !== kept.current) keep(next.pins);
  }, [active, selection, keep]);
  const finish = useCallback(() => {
    setActive(false);
    setWaiting(null);
    light(null);
    keep([]);
  }, [setActive, keep]);
  useEffect(() => {
    if (!active) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !event.defaultPrevented) finish();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [active, finish]);
  const start = useCallback(() => setActive(true), [setActive]);
  const remove = useCallback(
    (key: string) => {
      keep(removePin(kept.current, key, waiting));
      setWaiting(null);
      light((current) => (current === key ? null : current));
    },
    [keep, waiting],
  );
  const swap = useCallback(
    (key: string) => {
      if (!waiting) return;
      keep(swapPin(kept.current, key, waiting));
      setWaiting(null);
      light((current) => (current === key ? waiting.key : current));
    },
    [keep, waiting],
  );
  return { pins, waiting, active, lit, light, start, finish, remove, swap };
}

export type Compare = ReturnType<typeof useCompare>;
