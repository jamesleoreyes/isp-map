"use client";

import type { Filter } from "@isp-map/core";
import type { CellIsp, PlaceOffer, SatelliteOffer } from "@isp-map/validation";
import { Fragment } from "react";
import { coverageOf } from "../_lib/coverage";
import {
  fastestOf,
  homesWord,
  offerSpeed,
  reach,
  shortPercent,
  tierSpeed,
} from "../_lib/offers";
import type { Quote } from "../_lib/prices";
import { type ItemProps, Opens, ProviderItem } from "./provider-item";
import { MeterLine, NoteLine, PairLines } from "./service-lines";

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

type Isp = PlaceOffer["isp"];

/**
 * A provider's offers at a place, a line to each, and how many of the
 * place's homes each is for: one offer in a panel's list, or all of them
 * in a comparison's row.
 */
export function OfferRow({
  isp,
  offers,
  of,
  meets,
  quote,
  item,
}: {
  isp: Isp;
  offers: readonly PlaceOffer[];
  of: number;
  meets: boolean;
  quote: Quote | null;
  item?: ItemProps;
}) {
  return (
    <ProviderItem isp={isp} meets={meets} quote={quote} more={false} {...item}>
      {() =>
        offers.map((offer) => (
          <NoteLine
            key={offer.tech}
            group={offer.group}
            lowLatency={offer.lowLatency}
            speed={offerSpeed(offer.maxDown, offer.maxUp)}
            note={reach(offer.homes, of)}
          />
        ))
      }
    </ProviderItem>
  );
}

/**
 * A provider in a hexagon: a line for each group it offers there, the
 * fastest first, with a bar of the hexagon's homes it reaches. Opened, each
 * line lists the speeds its homes get and how many get each. Without the
 * hexagon's homes, as under an address's "Nearby", it counts them plainly.
 */
export function CellIspRow({
  isp,
  of,
  meets,
  quote,
  filter,
  item,
}: {
  isp: CellIsp;
  of: number | null;
  meets: boolean;
  quote: Quote | null;
  filter: Filter;
  item?: ItemProps;
}) {
  return (
    <ProviderItem isp={isp.isp} meets={meets} quote={quote} more {...item}>
      {(open) =>
        fastestFirst(isp.offers).map((offer) => {
          const coverage = coverageOf(offer, filter, isp.isp.slug);
          const top = fastestOf(offer);
          return (
            <Fragment key={`${offer.group}-${offer.lowLatency}`}>
              {of ? (
                <MeterLine offer={offer} coverage={coverage} of={of} />
              ) : (
                <NoteLine
                  group={offer.group}
                  lowLatency={offer.lowLatency}
                  speed={tierSpeed(top.down, top.up)}
                  note={homesWord(offer.homes)}
                />
              )}
              <Opens open={open}>
                <PairLines coverage={coverage} />
              </Opens>
            </Fragment>
          );
        })
      }
    </ProviderItem>
  );
}

/** A provider's satellite offers across the place's state, a line to each. */
export function SatelliteRow({
  isp,
  offers,
  meets,
  quote,
  item,
}: {
  isp: Isp;
  offers: readonly SatelliteOffer[];
  meets: boolean;
  quote: Quote | null;
  item?: ItemProps;
}) {
  return (
    <ProviderItem isp={isp} meets={meets} quote={quote} more={false} {...item}>
      {() =>
        offers.map((offer) => (
          <NoteLine
            key={offer.tech}
            group={offer.group}
            lowLatency={offer.lowLatency}
            speed={offerSpeed(offer.maxDown, offer.maxUp)}
            note={`${shortPercent(offer.share, 1)} of the state`}
          />
        ))
      }
    </ProviderItem>
  );
}
