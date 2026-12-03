"use client";

import { Button } from "@isp-map/ui/components/button";
import { Spinner } from "@isp-map/ui/components/spinner";
import { toastManager } from "@isp-map/ui/components/toast";
import { cn } from "@isp-map/ui/lib/utils";
import {
  LinkIcon,
  LocateFixedIcon,
  LocateOffIcon,
  ShareIcon,
} from "lucide-react";
import type { MouseEvent, ReactNode } from "react";
import { shareView } from "../_lib/share-view";
import { FAILURES, type FindMe, type Locating } from "../_lib/use-locate";
import { Tip } from "./tip";

// A tool that can't act now says so, and keeps its focus: a disabled
// button would drop it. Its tooltip says why.
const TOOL =
  "rounded-lg transition-[scale,background-color,opacity] duration-150 ease-out active:scale-[0.96] aria-disabled:cursor-default aria-disabled:opacity-64 aria-disabled:hover:bg-transparent aria-disabled:active:scale-100";

/** Where a tool's tooltip opens: over a row, or beside a column. */
export type Side = "top" | "left";

/** One of the toolbar's buttons, named in its tooltip with the key that does the same. */
export function Tool({
  label,
  side,
  keys,
  onClick,
  off = false,
  className,
  children,
}: {
  label: string;
  side: Side;
  /** The keys that do the same, which the tooltip shows. */
  keys?: readonly string[];
  onClick: (event: MouseEvent) => void;
  off?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Tip label={label} side={side} keys={keys}>
      <Button
        variant="ghost"
        size="icon-lg"
        aria-label={label}
        aria-disabled={off || undefined}
        onClick={off ? undefined : onClick}
        className={cn(TOOL, className)}
      >
        {children}
      </Button>
    </Tip>
  );
}

// The locate button's looks share one place and cross-fade, as the theme
// switch's icons do: in from a quarter size and blurred, over 300ms.
const FACE =
  "col-start-1 row-start-1 transition-[opacity,filter,scale] duration-300 ease-[cubic-bezier(0.2,0,0,1)] data-[on=false]:scale-25 data-[on=false]:opacity-0 data-[on=false]:blur-[4px]";

/**
 * Finds where the visitor is. It spins while it looks, is crossed out
 * while finding them can't work, and is tinted while their mark is on the
 * map. Its tooltip says what it does, or why it can't.
 */
export function LocateTool({ find, side }: { find: FindMe; side: Side }) {
  const label: Record<Locating, string> = {
    idle: "Show where I am",
    locating: "Finding where you are",
    failed: find.failure ? FAILURES[find.failure].title : "Try again",
  };
  return (
    <Tool
      label={label[find.state]}
      side={side}
      keys={["L"]}
      off={find.state === "locating"}
      onClick={find.locate}
    >
      <span className="grid place-items-center">
        <LocateFixedIcon
          data-on={find.state === "idle"}
          className={cn(FACE, find.you && "text-info")}
        />
        <span
          aria-hidden="true"
          data-on={find.state === "locating"}
          className={cn(FACE, "flex")}
        >
          <Spinner />
        </span>
        <LocateOffIcon data-on={find.state === "failed"} className={FACE} />
      </span>
    </Tool>
  );
}

/**
 * Shares the page's address, which holds the map's view and filters and
 * never an address searched: a phone's own share sheet, or a copied link,
 * which a toast confirms.
 */
export function ShareTool({
  side,
  wide,
  shareUrl,
}: {
  side: Side;
  wide: boolean;
  shareUrl: (href: string) => string;
}) {
  const share = async () => {
    const done = await shareView(shareUrl(window.location.href));
    if (done === "copied") {
      toastManager.add({
        type: "success",
        title: "Link copied",
        description:
          "It opens this view with these filters, never an address you searched.",
      });
    } else if (done === "failed") {
      toastManager.add({
        type: "error",
        title: "The link couldn't be copied",
        description: "Copy it from the address bar instead.",
      });
    }
  };
  return (
    <Tool
      label={wide ? "Copy a link to this view" : "Share this view"}
      side={side}
      onClick={() => void share()}
    >
      {wide ? <LinkIcon /> : <ShareIcon />}
    </Tool>
  );
}
