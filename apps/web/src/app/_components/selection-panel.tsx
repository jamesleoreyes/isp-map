"use client";

import { type Shown, useLeaving, useShown } from "../_lib/use-leaving";
import { ROOMY, useMediaQuery, WIDE } from "../_lib/use-media-query";
import { PanelBody, type PanelProps } from "./panel-body";
import { SelectionSheet } from "./selection-sheet";

// Beside the map, as tall as it, and as wide as what it holds: the dock
// sets its width, and shows it while it's open or sliding out (dock.ts).
// It never takes more than leaves the map 40rem. Its color runs on past
// its right edge, so as it slides across, no gap opens behind it.
const SIDE =
  "invisible absolute inset-y-0 right-0 z-20 flex w-[min(var(--side),calc(100%-40rem))] flex-col border-s bg-background p-3.5 after:absolute after:inset-y-0 after:left-full after:w-screen after:bg-background data-[shown=true]:visible";

// What it held stays as long as it takes to slide out (dock.ts).
const LEAVING_MS = 300;

function labelOf(shown: Shown | null): string {
  if (shown?.selection.kind === "place") return shown.selection.place.name;
  return "This area";
}

/**
 * The panel for what's picked, or for the places compared: beside the map
 * on a wide screen, which makes room for it, where comparing sets the
 * places side by side, or in tabs where there isn't room; and in a sheet
 * at the foot of a narrow one, in tabs. Closing it ends any comparing too.
 */
export function SelectionPanel(props: PanelProps) {
  const wide = useMediaQuery(WIDE);
  const roomy = useMediaQuery(ROOMY);
  const shown = useShown(props.picked);
  const { compare } = props.comparison;
  const open = props.picked.selection !== null || compare.active;
  const present = useLeaving(open, LEAVING_MS);
  const label = compare.active ? "Compare places" : labelOf(shown);
  const close = () => {
    compare.finish();
    props.picked.close();
  };
  const body = (
    <PanelBody
      props={props}
      shown={shown}
      room={{ wide, roomy }}
      close={close}
    />
  );
  if (!wide) {
    return (
      <SelectionSheet label={label} open={open} onClose={close}>
        {body}
      </SelectionSheet>
    );
  }
  return (
    <aside
      data-slot="side-panel"
      aria-label={label}
      inert={!open}
      className={SIDE}
    >
      {present && body}
    </aside>
  );
}
