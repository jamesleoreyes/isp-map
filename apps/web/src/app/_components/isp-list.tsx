"use client";

import {
  ComboboxItem,
  ComboboxList,
  ComboboxPrimitive,
} from "@isp-map/ui/components/combobox";
import { useVirtualizer } from "@tanstack/react-virtual";
import { type RefObject, useLayoutEffect, useMemo, useRef } from "react";
import type { IspGroup, IspItem } from "../_lib/isp-groups";
import { type IspRow, rowsOf } from "../_lib/isp-rows";
import { ProviderMark } from "./provider-mark";

/** Brings the provider at an index into the list's window, before the highlight lands on it. */
export type ScrollToIsp = (index: number) => void;

// What a row measures until it's drawn and measured: a heading, ruled off
// or not, and a provider, with a line of detail under its name or not.
function guessOf(row: IspRow | undefined): number {
  if (row?.kind === "heading") return row.rule ? 37 : 28;
  return row?.isp.detail ? 44 : 32;
}

// The list's room above its first row and below its last.
const EDGE = 4;

// The rows drawn past each end of the window, so arrowing onto the next
// one never waits for it to be drawn.
const OVERSCAN = 8;

// As tall as the popup can be (combobox.tsx), so its first drawing fills it.
const OPEN_HEIGHT = 368;

// The scroll area the list sits in (scroll-area.tsx), which it scrolls.
const VIEWPORT = '[data-slot="scroll-area-viewport"]';

function IspOption({
  isp,
  index,
  count,
}: {
  isp: IspItem;
  index: number;
  count: number;
}) {
  return (
    <ComboboxItem
      value={isp}
      index={index}
      disabled={isp.satellite}
      aria-setsize={count}
      aria-posinset={index + 1}
    >
      <span className="flex min-w-0 items-center gap-2">
        <ProviderMark isp={isp} />
        <span className="flex min-w-0 flex-col">
          <span className="truncate">{isp.name}</span>
          {isp.detail && (
            <span className="truncate text-muted-foreground text-xs">
              {isp.detail}
            </span>
          )}
        </span>
      </span>
    </ComboboxItem>
  );
}

function Heading({ label, rule }: { label?: string; rule: boolean }) {
  return (
    <>
      {rule && <div aria-hidden="true" className="mx-2 my-1 h-px bg-border" />}
      {label && (
        <div className="px-2 py-1.5 font-medium text-muted-foreground text-xs">
          {label}
        </div>
      )}
    </>
  );
}

/**
 * The window onto the rows: what's in it, measured as it's drawn, and,
 * through `scrollTo`, a way to bring a provider into it.
 */
function useWindow(
  rows: readonly IspRow[],
  rowOf: readonly number[],
  scrollTo: RefObject<ScrollToIsp | null>,
) {
  const body = useRef<HTMLDivElement | null>(null);
  const virtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () =>
      body.current?.closest<HTMLElement>(VIEWPORT) ?? null,
    estimateSize: (at) => guessOf(rows[at]),
    getItemKey: (at) => rows[at]?.key ?? at,
    overscan: OVERSCAN,
    paddingStart: EDGE,
    paddingEnd: EDGE,
    scrollPaddingStart: EDGE,
    scrollPaddingEnd: EDGE,
    indexAttribute: "data-row",
    initialRect: { width: 0, height: OPEN_HEIGHT },
  });
  useLayoutEffect(() => {
    scrollTo.current = (index) => {
      // The first provider brings its group's heading with it.
      const row = index === 0 ? 0 : rowOf[index];
      if (row !== undefined) virtualizer.scrollToIndex(row, { align: "auto" });
    };
    return () => {
      scrollTo.current = null;
    };
  }, [scrollTo, rowOf, virtualizer]);
  return { body, virtualizer };
}

/**
 * The providers the search leaves, drawn a window at a time: only the
 * rows in view, and a few past each end, are on the page, out of the
 * thousands there are, so the list opens at once. The highlight moves
 * through all of them; `scrollTo` brings one into the window first.
 */
export function IspList({
  scrollTo,
}: {
  scrollTo: RefObject<ScrollToIsp | null>;
}) {
  const groups = ComboboxPrimitive.useFilteredItems<IspGroup>();
  const { rows, rowOf, count } = useMemo(() => rowsOf(groups), [groups]);
  const { body, virtualizer } = useWindow(rows, rowOf, scrollTo);
  return (
    <ComboboxList className="not-empty:py-0">
      {rows.length > 0 && (
        <div
          ref={body}
          role="presentation"
          className="relative"
          style={{ height: virtualizer.getTotalSize() }}
        >
          {virtualizer.getVirtualItems().map((at) => {
            const row = rows[at.index];
            if (!row) return null;
            return (
              <div
                key={at.key}
                ref={virtualizer.measureElement}
                data-row={at.index}
                role="presentation"
                className="absolute inset-x-0 top-0"
                style={{ transform: `translateY(${at.start}px)` }}
              >
                {row.kind === "heading" ? (
                  <Heading label={row.label} rule={row.rule} />
                ) : (
                  <IspOption isp={row.isp} index={row.index} count={count} />
                )}
              </div>
            );
          })}
        </div>
      )}
    </ComboboxList>
  );
}
