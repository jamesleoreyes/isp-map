"use client";

import { Button } from "@isp-map/ui/components/button";
import {
  Collapsible,
  CollapsiblePanel,
  CollapsibleTrigger,
} from "@isp-map/ui/components/collapsible";
import { Spinner } from "@isp-map/ui/components/spinner";
import { cn } from "@isp-map/ui/lib/utils";
import { ChevronDownIcon, XIcon } from "lucide-react";
import type { ReactNode } from "react";
import { asOfDate } from "../_lib/describe";
import { FadingScroll } from "./fading-scroll";
import { Letter, useComparedPanel } from "./letter";

/**
 * A panel's heading: its title, with a small spinner by it while it loads
 * something new, a detail under it, and a close button. A place compared
 * heads itself with its letter, and its × takes it out.
 */
export function PanelHeader({
  letter,
  title,
  detail,
  busy = false,
  level: Heading = "h2",
  closeLabel,
  onClose,
}: {
  letter?: string;
  title: string;
  detail?: string | null;
  busy?: boolean;
  /** Its title's heading: a panel's own, or a place's under the comparison's. */
  level?: "h2" | "h3";
  closeLabel: string;
  onClose: () => void;
}) {
  return (
    <header className="flex items-start gap-2">
      {letter && (
        <span className="pt-0.5">
          <Letter letter={letter} />
        </span>
      )}
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <Heading className="font-semibold leading-snug">{title}</Heading>
          {busy && (
            <span
              aria-hidden="true"
              className="flex text-muted-foreground transition-opacity delay-150 duration-150 starting:opacity-0"
            >
              <Spinner className="size-3.5" />
            </span>
          )}
        </div>
        {detail && <p className="text-muted-foreground text-sm">{detail}</p>}
      </div>
      <Button
        aria-label={closeLabel}
        onClick={onClose}
        size="icon-sm"
        variant="ghost"
        className="transition-[scale] duration-150 ease-out active:scale-[0.96]"
      >
        <XIcon />
      </Button>
    </header>
  );
}

/**
 * A panel's frame: its heading, a close button, and what it shows, which
 * scrolls, fading at an edge with more beyond it. While it loads something
 * new, a small spinner sits by the title. As one of the places compared,
 * it heads itself with the place's letter and name, and its × takes the
 * place out.
 */
export function PanelShell({
  title,
  detail,
  busy = false,
  onClose,
  children,
}: {
  title: string;
  detail?: string;
  busy?: boolean;
  onClose: () => void;
  children: ReactNode;
}) {
  const compared = useComparedPanel();
  const name = compared?.title ?? title;
  return (
    <section
      aria-label={compared ? `${compared.letter}: ${name}` : name}
      className="flex max-h-full min-h-0 flex-col gap-3"
    >
      <PanelHeader
        letter={compared?.letter}
        title={name}
        detail={detail}
        busy={busy}
        closeLabel={compared ? `Take ${name} out` : "Close"}
        onClose={onClose}
      />
      <FadingScroll>
        <div className="flex flex-col gap-3 px-3.5">{children}</div>
      </FadingScroll>
    </section>
  );
}

/** Where the numbers come from, under every panel. */
export function FinePrint({ asOf }: { asOf?: string }) {
  return (
    <p className="text-muted-foreground text-xs">
      What providers report to the FCC{asOf ? ` as of ${asOfDate(asOf)}` : ""}.
      A building counts as one home. Prices are from broadband labels and can
      vary by address.
    </p>
  );
}

/**
 * What opens and closes a section: its title, how many it holds once
 * that's known, and a chevron that turns as it opens.
 */
export function SectionTrigger({
  title,
  count,
  className,
}: {
  title: string;
  count: number | null;
  className?: string;
}) {
  return (
    <CollapsibleTrigger
      className={cn(
        "group flex w-full items-center justify-between gap-2 rounded-md py-1 text-left font-medium text-sm",
        className,
      )}
    >
      <span>
        {title}
        {count !== null && (
          <span className="text-muted-foreground tabular-nums transition-opacity duration-200 starting:opacity-0">
            {" "}
            ({count})
          </span>
        )}
      </span>
      <ChevronDownIcon
        aria-hidden="true"
        className="size-4 text-muted-foreground transition-[rotate] group-data-panel-open:rotate-180"
      />
    </CollapsibleTrigger>
  );
}

/**
 * A list that opens and closes, with how many it holds once that's known:
 * closed at first, unless the caller keeps whether it's open.
 */
export function Section({
  title,
  count,
  open,
  onOpenChange,
  children,
}: {
  title: string;
  count: number | null;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  children: ReactNode;
}) {
  return (
    <Collapsible open={open} onOpenChange={onOpenChange}>
      <SectionTrigger title={title} count={count} />
      <CollapsiblePanel>
        <div className="flex flex-col gap-3">{children}</div>
      </CollapsiblePanel>
    </Collapsible>
  );
}
