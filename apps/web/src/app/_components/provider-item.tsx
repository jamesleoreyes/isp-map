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

/**
 * A provider's labeled price and the plan it's for, "$65/mo · Internet
 * Air", so it reads as that plan's price and not the line's under it: at
 * the end of its name's line, or under it where both don't fit, the plan
 * cut short before the price. An introductory price says so. Where no
 * label has been read, it says so quietly, in the same place.
 */
function Price({ quote }: { quote: Quote | null }) {
  if (!quote) {
    return (
      <span className="ms-auto text-muted-foreground text-xs">
        No price on file
      </span>
    );
  }
  const { price, plan } = quoteText(quote);
  return (
    <span className="ms-auto flex min-w-0 max-w-full items-baseline gap-1 text-sm">
      <span className="shrink-0 tabular-nums">{price}</span>
      {quote.plan.intro && (
        <span className="shrink-0 text-muted-foreground text-xs">intro</span>
      )}
      <span className="min-w-0 truncate text-muted-foreground text-xs">
        · {plan}
      </span>
    </span>
  );
}

// COSS's ghost button, laid out as the row it heads: as wide as the row,
// the name free to wrap, and its type, padding and icon as the rows'. The
// logo and chevron keep to the name's line when the price goes under it.
const HEADER =
  "group -mx-1.5 flex h-auto items-start justify-start gap-2 whitespace-normal rounded-md border-0 px-1.5 py-1 text-left font-normal text-base transition-colors duration-150 sm:h-auto sm:text-base [&_svg]:mx-0";

/**
 * A provider's logo, name and price, which open the rest when there's more
 * to show. In a comparison, its place's letter comes first for screen
 * readers, so the button names the place it's for.
 */
function Header({
  isp,
  quote,
  letter,
  open,
  controls,
  onToggle,
}: {
  isp: Isp;
  quote: Quote | null;
  letter?: string;
  open: boolean;
  controls: string;
  onToggle?: () => void;
}) {
  const line = (
    <>
      {letter && <span className="sr-only">{`${letter}: `}</span>}
      <ProviderMark isp={isp} className="mt-px" />
      <span className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-2 gap-y-0.5">
        <span className="min-w-0 grow font-medium leading-snug">
          {isp.name}
        </span>
        <Price quote={quote} />
      </span>
    </>
  );
  if (!onToggle) return <div className="flex items-start gap-2">{line}</div>;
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
        className="mt-0.5 size-4 shrink-0 text-muted-foreground opacity-100 transition-[rotate] duration-200 ease-out group-hover:text-foreground group-aria-expanded:rotate-180"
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
 * Where a provider's item is, and who keeps whether it's open: an item of
 * a panel's list, open on its own; or, in a comparison's row, a place's
 * cell, which opens and closes with the row and says its place's letter.
 */
export type ItemProps = {
  as?: "li" | "div";
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  letter?: string;
};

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
  as: Item = "li",
  open: kept,
  onOpenChange,
  letter,
  children,
}: ItemProps & {
  isp: Isp;
  meets: boolean;
  quote: Quote | null;
  /** Whether its lines have more to show when opened than its price's label. */
  more: boolean;
  children: (open: boolean) => ReactNode;
}) {
  const [own, setOwn] = useState(false);
  const open = kept ?? own;
  const setOpen = onOpenChange ?? setOwn;
  const id = useId();
  const opens = more || quote !== null;
  return (
    <Item
      className={
        meets
          ? "flex flex-col gap-1 py-2.5"
          : "flex flex-col gap-1 py-2.5 opacity-55"
      }
    >
      <Header
        isp={isp}
        quote={quote}
        letter={letter}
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
    </Item>
  );
}
