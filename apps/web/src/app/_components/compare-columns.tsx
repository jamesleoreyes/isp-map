"use client";

import { useEffect, useRef } from "react";
import { type Compared, LETTERS } from "../_lib/use-compared";
import { type PanelData, PinPanel } from "./compare-pin";
import { CompareSlot, EmptyCompare } from "./compare-start";

type Props = {
  compared: readonly Compared[];
  data: PanelData;
  /** The place a swap is aimed at, whose column dims. */
  aimed: string | null;
  onRemove: (key: string) => void;
  /** Picks a place out on the map while the pointer or focus is on its panel, or none. */
  onLight: (key: string | null) => void;
};

/**
 * A place's column, as wide as its panel is on its own, or where three
 * don't fit so, as narrow as 19rem to share the room: it comes in softly,
 * scrolls into view as it does, and dims while a swap is aimed at it.
 */
function Column({
  compared,
  data,
  aimed,
  onRemove,
  onLight,
}: Omit<Props, "compared" | "aimed"> & {
  compared: Compared;
  aimed: boolean;
}) {
  const column = useRef<HTMLElement>(null);
  useEffect(() => {
    column.current?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, []);
  const key = compared.pin.key;
  return (
    // While the pointer or the focus is on a place's panel, the map picks
    // its place out. Nothing here takes a click of its own.
    <article
      ref={column}
      data-aimed={aimed}
      onPointerEnter={() => onLight(key)}
      onPointerLeave={() => onLight(null)}
      onFocus={() => onLight(key)}
      onBlur={(event) => {
        const next = event.relatedTarget as Node | null;
        if (!event.currentTarget.contains(next)) onLight(null);
      }}
      className="flex min-h-0 w-96 min-w-76 flex-col px-3.5 transition-opacity duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] starting:opacity-0 data-[aimed=true]:opacity-35"
    >
      <PinPanel compared={compared} data={data} onRemove={onRemove} />
    </article>
  );
}

/**
 * The places compared side by side, each in its own panel: the first at
 * the screen's edge, where its panel was, and each after it to its left,
 * where the slot it was picked for was; then the slot for the next, while
 * there's room, as slim as it was before comparing. Wider than the room
 * beside the filters, they scroll sideways, and a place that joins scrolls
 * into view. A place's panel under the pointer picks its place out on the
 * map.
 */
export function CompareColumns({
  compared,
  data,
  aimed,
  onRemove,
  onLight,
}: Props) {
  const room = compared.length < LETTERS.length;
  if (compared.length === 0) {
    return (
      // As wide as a panel's insides, where the first place's panel will go.
      <div className="flex min-h-0 w-[22.25rem] flex-1">
        <EmptyCompare tall />
      </div>
    );
  }
  return (
    <div className="-mx-3.5 flex min-h-0 flex-1 flex-row-reverse overflow-x-auto overscroll-x-contain">
      <div className="flex min-h-0 min-w-0 flex-row-reverse divide-x divide-x-reverse">
        {compared.map((c) => (
          <Column
            key={c.pin.key}
            compared={c}
            data={data}
            aimed={aimed === c.pin.key}
            onRemove={onRemove}
            onLight={onLight}
          />
        ))}
      </div>
      {room && (
        <div className="flex shrink-0 ps-3.5">
          <CompareSlot armed />
        </div>
      )}
    </div>
  );
}
