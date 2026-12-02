"use client";

import { Button } from "@isp-map/ui/components/button";
import {
  Collapsible,
  CollapsiblePanel,
} from "@isp-map/ui/components/collapsible";
import { ChevronDownIcon } from "lucide-react";
import { type ReactNode, useId, useState } from "react";
import { type Quote, quoteText } from "../_lib/prices";
import { PriceLine } from "./price-line";
import { ProviderMark } from "./provider-mark";

type Isp = { id: number; name: string };

/** A provider's labeled price, at the end of its name's line; an introductory one says so. */
function Price({ quote }: { quote: Quote }) {
  return (
    <span className="shrink-0 text-sm tabular-nums">
      {quoteText(quote).price}
      {quote.plan.intro && (
        <span className="text-muted-foreground text-xs"> intro</span>
      )}
    </span>
  );
}

// COSS's ghost button, laid out as the row it heads: as wide as the row,
// the name free to wrap, and its type, padding and icon as the rows'.
const HEADER =
  "group -mx-1.5 flex h-auto justify-start gap-2 whitespace-normal rounded-md border-0 px-1.5 py-1 text-left font-normal text-base transition-colors duration-150 sm:h-auto sm:text-base [&_svg]:mx-0";

/** A provider's logo, name and price, which open the rest when there's more to show. */
function Header({
  isp,
  quote,
  open,
  controls,
  onToggle,
}: {
  isp: Isp;
  quote: Quote | null;
  open: boolean;
  controls: string;
  onToggle?: () => void;
}) {
  const line = (
    <>
      <ProviderMark isp={isp} />
      <span className="min-w-0 flex-1 font-medium leading-snug">
        {isp.name}
      </span>
      {quote && <Price quote={quote} />}
    </>
  );
  if (!onToggle) return <div className="flex items-center gap-2">{line}</div>;
  return (
    <Button
      variant="ghost"
      aria-expanded={open}
      aria-controls={controls}
      onClick={onToggle}
      className={HEADER}
    >
      {line}
      <ChevronDownIcon
        aria-hidden="true"
        className="size-4 shrink-0 text-muted-foreground opacity-100 transition-[rotate] duration-200 ease-out group-hover:text-foreground group-aria-expanded:rotate-180"
      />
    </Button>
  );
}

/** What opens under a line, and closes with it, as tall as it needs. */
export function Opens({
  open,
  children,
}: {
  open: boolean;
  children: ReactNode;
}) {
  return (
    <Collapsible open={open}>
      <CollapsiblePanel>{children}</CollapsiblePanel>
    </Collapsible>
  );
}

/**
 * A provider in a panel's list: its name's line, then a line for each kind
 * of service it offers. Its name opens what those come to and the label
 * its price is from. One the filters miss is dimmed.
 */
export function ProviderItem({
  isp,
  meets,
  quote,
  more,
  children,
}: {
  isp: Isp;
  meets: boolean;
  quote: Quote | null;
  /** Whether its lines have more to show when opened than its price's label. */
  more: boolean;
  children: (open: boolean) => ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const opens = more || quote !== null;
  return (
    <li
      className={
        meets
          ? "flex flex-col gap-1 py-2.5"
          : "flex flex-col gap-1 py-2.5 opacity-55"
      }
    >
      <Header
        isp={isp}
        quote={quote}
        open={open}
        controls={id}
        onToggle={opens ? () => setOpen(!open) : undefined}
      />
      <div id={id} className="@container flex flex-col gap-1 ps-7 text-xs">
        {children(open)}
        {quote && (
          <Opens open={open}>
            <PriceLine quote={quote} name={isp.name} />
          </Opens>
        )}
      </div>
      {!meets && (
        <span className="sr-only">Doesn&apos;t meet your filter.</span>
      )}
    </li>
  );
}
