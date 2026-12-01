"use client";

import { GROUP_LABELS, type Group } from "@isp-map/core";
import { Badge } from "@isp-map/ui/components/badge";
import type { CellIsp, PlaceOffer, SatelliteOffer } from "@isp-map/validation";
import { Fragment, type ReactNode } from "react";
import {
  fastestOf,
  homesBySpeed,
  homesWord,
  offerSpeed,
  percent,
  reach,
  tierPair,
} from "../_lib/offers";
import type { Quote } from "../_lib/prices";
import { PriceLine } from "./price-line";
import { ProviderMark } from "./provider-mark";

/*
 * A provider's row, the same in every panel: its mark and name with its
 * speed beside them, then what that's over and for how many homes, then
 * its price. A hexagon's row adds a line for each other technology the
 * provider offers there.
 */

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

/** A provider's mark and name, with its speed beside them. */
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

/** What an offer is over and for whom: its group's badge, then the rest in small type. */
function Details({
  group,
  lowLatency,
  children,
}: {
  group: Group | null;
  lowLatency: boolean;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 ps-7 text-muted-foreground text-xs">
      <Badge variant="outline">{groupLabel(group)}</Badge>
      {!lowLatency && <span>High latency</span>}
      {children}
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
      <Details group={offer.group} lowLatency={offer.lowLatency}>
        <span>{reach(offer.homes, of)}</span>
      </Details>
      {quote && <PriceLine quote={quote} name={offer.isp.name} />}
    </Row>
  );
}

type TierOffer = CellIsp["offers"][number];

/**
 * A hexagon's offers by the fastest tiers their homes get: the fastest
 * download first, then the fastest upload, then the most homes at them.
 */
export function fastestFirst(offers: readonly TierOffer[]): TierOffer[] {
  return [...offers].sort((a, b) => {
    const x = fastestOf(a);
    const y = fastestOf(b);
    return y.down - x.down || y.up - x.up || y.homes - x.homes;
  });
}

/** Phrases run together with middle dots, which a line breaks after but never inside. */
function Phrases({ parts }: { parts: readonly string[] }) {
  return (
    <span className="tabular-nums">
      {parts.map((part, i) => (
        <Fragment key={part}>
          {i > 0 && " · "}
          <span className="whitespace-nowrap">{part}</span>
        </Fragment>
      ))}
    </span>
  );
}

/** An offer's fastest tiers at the start of a line: "Under 25 / under 3 Mbps", "1 Gig+ / 20+ Mbps". */
function tierSpeed(offer: TierOffer): string {
  const { down, up } = fastestOf(offer);
  const pair = tierPair(down, up);
  return pair.charAt(0).toUpperCase() + pair.slice(1);
}

/**
 * A provider in a hexagon, read like an offer at an address: its fastest
 * offer's tiers beside its name, then that offer's group and the homes
 * that get those tiers, then a line for each other group it offers there.
 * Each says too what speeds the rest of its homes get. Without the
 * hexagon's homes, as under an address's "Nearby", its homes are counted
 * plainly.
 */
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
  const [first, ...others] = fastestFirst(isp.offers);
  return (
    <Row meets={meets}>
      <NameLine
        isp={isp.isp}
        aside={first ? tierSpeed(first) : homesWord(isp.homes)}
      />
      {first && (
        <Details group={first.group} lowLatency={first.lowLatency}>
          <Phrases parts={homesBySpeed(first, of)} />
        </Details>
      )}
      {others.map((offer) => (
        <Details
          key={`${offer.group}-${offer.lowLatency}`}
          group={offer.group}
          lowLatency={offer.lowLatency}
        >
          <Phrases parts={[tierSpeed(offer), ...homesBySpeed(offer, of)]} />
        </Details>
      ))}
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
      <Details group={offer.group} lowLatency={offer.lowLatency}>
        <span>Reported for {percent(offer.share, 1)} of the state's homes</span>
      </Details>
      {quote && <PriceLine quote={quote} name={offer.isp.name} />}
    </Row>
  );
}
