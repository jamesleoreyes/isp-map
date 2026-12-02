"use client";

import { Button } from "@isp-map/ui/components/button";
import { XIcon } from "lucide-react";
import { useState } from "react";
import { PINS_MAX } from "../_lib/pins";
import { type CompareTable, useCompareTable } from "../_lib/use-compare-table";
import type { Compared } from "../_lib/use-compared";
import { SortLine } from "./cell-panel";
import { CompareColumns } from "./compare-columns";
import type { PanelData } from "./compare-pin";
import { CompareTabs } from "./compare-tabs";

const PRESS = "transition-[scale] duration-150 ease-out active:scale-[0.96]";

/**
 * A place picked while the comparison is full, and the letters of the
 * places it can take the place of. Aiming at a letter, by pointer or by
 * keyboard, dims that place's panel or tab, so it's plain which would go.
 * Its × keeps the places as they are.
 */
function SwapPrompt({
  waiting,
  compared,
  onAim,
  onSwap,
  onKeep,
}: {
  waiting: Compared;
  compared: readonly Compared[];
  onAim: (key: string | null) => void;
  onSwap: (key: string) => void;
  onKeep: () => void;
}) {
  return (
    <div className="flex items-center gap-3 rounded-xl bg-foreground/5 py-1.5 ps-3 pe-1.5 transition-[opacity,translate] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] [contain:inline-size] starting:opacity-0 motion-safe:starting:-translate-y-1">
      <div className="min-w-0 flex-1">
        <p className="truncate font-medium text-sm">{waiting.title}</p>
        <p className="text-muted-foreground text-xs">Swap it in for</p>
      </div>
      <div className="flex items-center gap-1">
        {compared.map((c) => (
          <Button
            key={c.pin.key}
            size="icon-sm"
            variant="outline"
            aria-label={`${c.letter}, ${c.title}`}
            onClick={() => onSwap(c.pin.key)}
            onPointerEnter={() => onAim(c.pin.key)}
            onPointerLeave={() => onAim(null)}
            onFocus={() => onAim(c.pin.key)}
            onBlur={() => onAim(null)}
            className={`rounded-full font-semibold ${PRESS}`}
          >
            {c.letter}
          </Button>
        ))}
        <Button
          size="icon-sm"
          variant="ghost"
          aria-label="Keep these places"
          onClick={onKeep}
          className={PRESS}
        >
          <XIcon />
        </Button>
      </div>
    </div>
  );
}

/**
 * What the head says under its title: that there are none yet, which the
 * empty slot under it explains; how many places of how many, and while
 * there's room, how to add another, where the slot beside the places is
 * too slim to say; and once full, what picking another does.
 */
function CountLine({ count, roomy }: { count: number; roomy: boolean }) {
  if (count === 0) return <>No places yet</>;
  if (count >= PINS_MAX)
    return <>{`${count} of ${PINS_MAX} · pick another to swap`}</>;
  if (!roomy) return <>{`${count} of ${PINS_MAX} places`}</>;
  return (
    <>
      {count} of {PINS_MAX} · to add another,{" "}
      <span className="pointer-coarse:hidden">click</span>
      <span className="hidden pointer-coarse:inline">tap</span> a hexagon on the
      map or search for an address
    </>
  );
}

/**
 * The comparison's heading: its title, how many places it holds, Done and
 * the ×, and under them, once for every place, the key to the bars and
 * the order their providers keep. Its words wrap to the places' width
 * rather than widening the panel.
 */
function CompareHead({
  count,
  roomy,
  table,
  byPrice,
  onSort,
  onDone,
  onClose,
}: {
  count: number;
  roomy: boolean;
  table: CompareTable;
  byPrice: boolean;
  onSort: (byPrice: boolean) => void;
  onDone: () => void;
  onClose: () => void;
}) {
  return (
    <header className="flex flex-col gap-3 [contain:inline-size]">
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <h2 className="font-semibold leading-snug">Compare places</h2>
          <p className="text-muted-foreground text-sm">
            <CountLine count={count} roomy={roomy} />
          </p>
        </div>
        <Button size="sm" variant="outline" onClick={onDone} className={PRESS}>
          Done
        </Button>
        <Button
          aria-label="Close"
          onClick={onClose}
          size="icon-sm"
          variant="ghost"
          className={PRESS}
        >
          <XIcon />
        </Button>
      </div>
      {count > 0 && (
        <SortLine
          count={table.count}
          bars={table.bars}
          byPrice={byPrice}
          onChange={onSort}
        />
      )}
    </header>
  );
}

/**
 * The panel while places are compared, lettered as the map marks them:
 * side by side where there's room for them, each provider on one row
 * across them, and in tabs where there isn't, each place in the panel it
 * has when it's picked, with the slot for the next place while there's
 * room for it. Their providers keep one order, the fastest first or the
 * cheapest, set once for them all under the heading, with the key to the
 * bars. Once it's full, a place picked waits above them to be swapped in.
 * Done goes back to the panel for what's picked; the × closes it all.
 */
export function CompareView({
  compared,
  waiting,
  data,
  roomy,
  sheet,
  onRemove,
  onLight,
  onShow,
  onSwap,
  onKeep,
  onDone,
  onClose,
}: {
  compared: readonly Compared[];
  /** A place picked while the comparison was full, waiting to be swapped in. */
  waiting: Compared | null;
  data: PanelData;
  /** Whether there's room to set the places side by side. */
  roomy: boolean;
  /** Whether it's in a phone's sheet, where the places' tabs sit at its foot, in reach of a thumb. */
  sheet: boolean;
  onRemove: (key: string) => void;
  /** Picks a place out on the map, as it's looked at, or none. */
  onLight: (key: string | null) => void;
  /** Brings a place wholly into view on the map, as its tab opens. */
  onShow: (key: string) => void;
  onSwap: (key: string) => void;
  onKeep: () => void;
  onDone: () => void;
  onClose: () => void;
}) {
  const [aimed, setAimed] = useState<string | null>(null);
  const [byPrice, setByPrice] = useState(false);
  const table = useCompareTable(compared, data.vintage, data.filter, byPrice);
  const swap = (key: string) => {
    setAimed(null);
    onSwap(key);
  };
  const places = {
    compared,
    data,
    aimed: waiting ? aimed : null,
    onRemove,
    onLight,
  };
  return (
    <section
      aria-label="Compare places"
      className="flex max-h-full min-h-0 flex-1 flex-col gap-3"
    >
      <CompareHead
        count={compared.length}
        roomy={roomy}
        table={table}
        byPrice={byPrice}
        onSort={setByPrice}
        onDone={onDone}
        onClose={onClose}
      />
      <p className="sr-only" aria-live="polite">
        {waiting
          ? `${waiting.title} is waiting. Swap it in for one of the places compared, or keep them.`
          : ""}
      </p>
      {waiting && (
        <SwapPrompt
          waiting={waiting}
          compared={compared}
          onAim={setAimed}
          onSwap={swap}
          onKeep={onKeep}
        />
      )}
      {roomy ? (
        <CompareColumns {...places} table={table} />
      ) : (
        <CompareTabs
          {...places}
          order={{ byPrice, rank: table.rank }}
          onShow={onShow}
          tabsAt={sheet ? "bottom" : "top"}
        />
      )}
    </section>
  );
}
