"use client";

import {
  ToggleGroup,
  ToggleGroupItem,
} from "@isp-map/ui/components/toggle-group";
import { cn } from "@isp-map/ui/lib/utils";
import { useEffect, useState } from "react";
import { summaryWords } from "../_lib/compare-summary";
import { nextLetter } from "../_lib/pins";
import type { Compared } from "../_lib/use-compared";
import { type PanelData, PinPanel } from "./compare-pin";
import { AddBar, EmptyCompare } from "./compare-start";
import { Letter, type SharedOrder } from "./letter";

type Props = {
  compared: readonly Compared[];
  data: PanelData;
  /** The order the places' providers keep, one for them all, as they do side by side. */
  order: SharedOrder;
  /** The place a swap is aimed at, whose tab dims. */
  aimed: string | null;
  onRemove: (key: string) => void;
  /** Where the tabs sit: over the panel beside the map, or at the foot of a phone's sheet, in reach of a thumb. */
  tabsAt?: "top" | "bottom";
  /** Picks the open place out on the map, or none once the tabs go. */
  onLight: (key: string | null) => void;
  /** Brings a place wholly into view on the map, as its tab is picked. */
  onShow?: (key: string) => void;
};

/**
 * Which place's panel is open: the one picked from the tabs, or the
 * newest, which opens as it joins. The places keep their letters' order,
 * so the newest is the one not there before, wherever its letter puts it.
 */
function useOpenTab(compared: readonly Compared[]) {
  const keys = compared.map((c) => c.pin.key);
  const [open, setOpen] = useState(keys.at(-1) ?? null);
  const [seen, setSeen] = useState<readonly string[]>(keys);
  if (keys.join("\n") !== seen.join("\n")) {
    const joined = keys.find((key) => !seen.includes(key));
    setSeen(keys);
    if (joined) setOpen(joined);
  }
  const shown =
    compared.find((c) => c.pin.key === open) ?? compared.at(-1) ?? null;
  return [shown, setOpen] as const;
}

/**
 * A place's tab: its letter and name, and in a few words how it does, so
 * the tabs compare at a glance. At a sheet's foot the tabs share its width
 * equally, their words centered, as a phone's tab bar does.
 */
function Tab({
  compared,
  aimed,
  fill,
}: {
  compared: Compared;
  aimed: boolean;
  fill: boolean;
}) {
  const { pin, letter, short, title, summary } = compared;
  return (
    <ToggleGroupItem
      value={pin.key}
      aria-label={`${letter}: ${title}`}
      data-aimed={aimed}
      className={cn(
        "h-auto min-w-0 max-w-44 shrink-0 flex-col items-start gap-0.5 rounded-xl border-foreground/10 px-2.5 py-1.5 text-start transition-[opacity,background-color,border-color] duration-150 sm:h-auto data-pressed:border-foreground/20 data-[aimed=true]:opacity-35",
        fill && "max-w-none flex-1 basis-0 items-center text-center",
      )}
    >
      <span className="flex min-w-0 max-w-full items-center justify-center gap-1.5 text-sm">
        <Letter letter={letter} />
        <span className="truncate">{short}</span>
      </span>
      <span className="font-normal text-muted-foreground text-xs tabular-nums">
        {summary ? summaryWords(summary) : "Loading…"}
      </span>
    </ToggleGroupItem>
  );
}

/**
 * The places compared, one at a time, where there isn't room for them
 * side by side: a tab for each, the slot for the next while there's room,
 * and the open place's own panel. Beside the map the tabs head the panel;
 * in a phone's sheet they stay at its foot, at the screen's bottom however
 * far up it's pulled, where a thumb reaches them, as the panel above them
 * scrolls. The open place is picked out on the map, and picking a tab
 * brings its place into view there.
 */
export function CompareTabs({
  compared,
  data,
  order,
  aimed,
  onRemove,
  tabsAt = "top",
  onLight,
  onShow,
}: Props) {
  const [shown, setOpen] = useOpenTab(compared);
  const next = nextLetter(compared.map((c) => c.pin));
  // The open place is the one picked out on the map.
  const open = shown?.pin.key ?? null;
  useEffect(() => onLight(open), [open, onLight]);
  useEffect(() => () => onLight(null), [onLight]);
  if (compared.length === 0) return <EmptyCompare />;
  const tabs = (
    <ToggleGroup
      aria-label="Places compared"
      value={shown ? [shown.pin.key] : []}
      onValueChange={(value) => {
        // Picking the open tab again leaves it open, and brings its place
        // back into view, after the map's been moved off it.
        const key = (value[0] as string | undefined) ?? open;
        if (!key) return;
        setOpen(key);
        onShow?.(key);
      }}
      className={cn(
        "-mx-3.5 w-auto shrink-0 gap-1.5 overflow-x-auto px-3.5 py-0.5",
        tabsAt === "bottom" && "overflow-x-visible border-t pt-3",
      )}
    >
      {compared.map((c) => (
        <Tab
          key={c.pin.key}
          compared={c}
          aimed={aimed === c.pin.key}
          fill={tabsAt === "bottom"}
        />
      ))}
    </ToggleGroup>
  );
  return (
    <>
      {tabsAt === "top" && tabs}
      {next && <AddBar letter={next} />}
      <div className="flex min-h-0 flex-1 flex-col">
        {shown && (
          <PinPanel
            key={shown.pin.key}
            compared={shown}
            data={data}
            order={order}
            onRemove={onRemove}
          />
        )}
      </div>
      {tabsAt === "bottom" && tabs}
    </>
  );
}
