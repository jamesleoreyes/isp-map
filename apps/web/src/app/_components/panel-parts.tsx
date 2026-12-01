"use client";

import { GROUP_LABELS, type Group } from "@isp-map/core";
import { Badge } from "@isp-map/ui/components/badge";
import { Button } from "@isp-map/ui/components/button";
import {
  Collapsible,
  CollapsiblePanel,
  CollapsibleTrigger,
} from "@isp-map/ui/components/collapsible";
import { Spinner } from "@isp-map/ui/components/spinner";
import type { CellIsp, PlaceOffer, SatelliteOffer } from "@isp-map/validation";
import { ChevronDownIcon, XIcon } from "lucide-react";
import type { ReactNode } from "react";
import { asOfDate } from "../_lib/describe";
import {
  homesWord,
  offerSpeed,
  percent,
  reach,
  tierPair,
} from "../_lib/offers";
import type { Quote } from "../_lib/prices";
import { PriceLine } from "./price-line";
import { ProviderMark } from "./provider-mark";

/**
 * A panel's frame: its heading, a close button, and what it shows, which
 * scrolls. While it loads something new, a small spinner sits by the title.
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
  return (
    <section
      aria-label={title}
      className="flex max-h-full min-h-0 flex-col gap-3"
    >
      <header className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <h2 className="font-semibold leading-snug">{title}</h2>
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
          aria-label="Close"
          onClick={onClose}
          size="icon-sm"
          variant="ghost"
          className="transition-[scale] duration-150 ease-out active:scale-[0.96]"
        >
          <XIcon />
        </Button>
      </header>
      {/* touch-auto: a sheet takes touches to drag, and this part scrolls instead. */}
      <div className="-mx-3.5 flex min-h-0 touch-auto flex-col gap-3 overflow-y-auto px-3.5">
        {children}
      </div>
    </section>
  );
}

export function Loading({ label }: { label: string }) {
  return (
    <p
      className="flex items-center gap-2 text-muted-foreground text-sm"
      role="status"
    >
      <Spinner className="size-4" />
      {label}
    </p>
  );
}

/** Where the numbers come from, under every panel. */
export function FinePrint({ asOf }: { asOf?: string }) {
  return (
    <p className="text-muted-foreground text-xs">
      What providers report to the FCC{asOf ? `, as of ${asOfDate(asOf)}` : ""}.
      A home is a building the FCC counts, so an apartment building counts once.
      Prices are from each provider&apos;s broadband label and can vary by
      address. Check with a provider before you sign up.
    </p>
  );
}

function groupLabel(group: Group | null): string {
  return group ? GROUP_LABELS[group] : "Other";
}

/** A row the filter doesn't reach is dimmed, and says so to a screen reader. */
function Row({ meets, children }: { meets: boolean; children: ReactNode }) {
  return (
    <li
      className={
        meets
          ? "flex flex-col gap-1 py-2"
          : "flex flex-col gap-1 py-2 opacity-55"
      }
    >
      {children}
      {!meets && <span className="sr-only">Doesn't meet your filter.</span>}
    </li>
  );
}

/** A provider's mark and name, with a number beside it. */
function NameLine({
  isp,
  aside,
}: {
  isp: { id: number; name: string };
  aside: string;
}) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="flex min-w-0 items-center gap-2">
        <ProviderMark isp={isp} />
        <span className="font-medium">{isp.name}</span>
      </span>
      <span className="shrink-0 text-sm tabular-nums">{aside}</span>
    </div>
  );
}

/** One provider's offer at a place: its speeds, and how many of the place's homes it's for. */
export function OfferRow({
  offer,
  of,
  meets,
  quote,
}: {
  offer: PlaceOffer;
  of: number;
  meets: boolean;
  quote: Quote | null;
}) {
  return (
    <Row meets={meets}>
      <NameLine
        isp={offer.isp}
        aside={offerSpeed(offer.maxDown, offer.maxUp)}
      />
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 ps-7 text-muted-foreground text-xs">
        <Badge variant="outline">{groupLabel(offer.group)}</Badge>
        {!offer.lowLatency && <span>High latency</span>}
        <span>{reach(offer.homes, of)}</span>
      </div>
      {quote && <PriceLine quote={quote} name={offer.isp.name} />}
    </Row>
  );
}

/** A provider in a cell: what it offers there as tiers, and how many homes. */
export function CellIspRow({
  isp,
  of,
  meets,
  quote,
}: {
  isp: CellIsp;
  of: number | null;
  meets: boolean;
  quote: Quote | null;
}) {
  const homes = of
    ? `${percent(isp.homes, of)} of homes`
    : homesWord(isp.homes);
  return (
    <Row meets={meets}>
      <NameLine isp={isp.isp} aside={homes} />
      <ul className="flex flex-col gap-0.5 ps-7 text-muted-foreground text-xs">
        {isp.offers.map((offer) => (
          <li
            key={`${offer.group}-${offer.lowLatency}`}
            className="flex justify-between gap-3"
          >
            <span>
              {GROUP_LABELS[offer.group]}
              {offer.lowLatency ? "" : ", high latency"}
            </span>
            <span className="tabular-nums">
              {tierPair(offer.down, offer.up)}
            </span>
          </li>
        ))}
      </ul>
      {quote && <PriceLine quote={quote} name={isp.isp.name} />}
    </Row>
  );
}

/** A satellite offer across the place's state. */
export function SatelliteRow({
  offer,
  meets,
  quote,
}: {
  offer: SatelliteOffer;
  meets: boolean;
  quote: Quote | null;
}) {
  return (
    <Row meets={meets}>
      <NameLine
        isp={offer.isp}
        aside={offerSpeed(offer.maxDown, offer.maxUp)}
      />
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 ps-7 text-muted-foreground text-xs">
        <Badge variant="outline">{groupLabel(offer.group)}</Badge>
        {!offer.lowLatency && <span>High latency</span>}
        <span>Reported for {percent(offer.share, 1)} of the state's homes</span>
      </div>
      {quote && <PriceLine quote={quote} name={offer.isp.name} />}
    </Row>
  );
}

/** A list that opens on demand, with how many it holds. */
export function Section({
  title,
  count,
  children,
}: {
  title: string;
  count: number;
  children: ReactNode;
}) {
  return (
    <Collapsible>
      <CollapsibleTrigger className="group flex w-full items-center justify-between gap-2 rounded-md py-1 text-left font-medium text-sm">
        <span>
          {title}{" "}
          <span className="text-muted-foreground tabular-nums">({count})</span>
        </span>
        <ChevronDownIcon
          aria-hidden="true"
          className="size-4 text-muted-foreground transition-[rotate] group-data-panel-open:rotate-180"
        />
      </CollapsibleTrigger>
      <CollapsiblePanel>
        <div className="flex flex-col gap-3">{children}</div>
      </CollapsiblePanel>
    </Collapsible>
  );
}
