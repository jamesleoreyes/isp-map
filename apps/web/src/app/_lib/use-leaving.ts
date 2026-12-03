"use client";

import type { CellAnswer } from "@isp-map/validation";
import { useEffect, useState } from "react";
import type { Selection, useSelection } from "./use-selection";

/** What's picked, and the cell's answer, as the panel shows them. */
export type Shown = {
  selection: NonNullable<Selection>;
  answer: CellAnswer | undefined;
};

/**
 * What's picked and the cell's answer, kept once the panel closes, so a
 * panel sliding away still shows what it held.
 */
export function useShown(
  picked: ReturnType<typeof useSelection>,
): Shown | null {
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
export function useLeaving(open: boolean, ms: number): boolean {
  const [present, setPresent] = useState(open);
  if (open && !present) setPresent(true);
  useEffect(() => {
    if (open) return;
    const timer = setTimeout(() => setPresent(false), ms);
    return () => clearTimeout(timer);
  }, [open, ms]);
  return present;
}
