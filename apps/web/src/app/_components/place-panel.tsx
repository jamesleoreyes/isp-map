"use client";

import { type Filter, STATES } from "@isp-map/core";
import type { LookupAnswer } from "@isp-map/validation";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { lookupQuery } from "../_lib/api";
import { ApiFailure } from "../_lib/api-failure";
import type { Suggestion } from "../_lib/geocode";
import { cellArea, theHomes } from "../_lib/offers";
import { useSatelliteOpen } from "../_lib/use-remembered-open";
import { EaseHeight } from "./ease-height";
import { useComparedPanel } from "./letter";
import { FinePrint, PanelShell, Section } from "./panel-parts";
import { CellIspList, OfferList, SatelliteList } from "./provider-lists";
import { PanelSkeleton } from "./provider-skeleton";
import { SortToggle } from "./sort-toggle";

/**
 * What the offers are for, in a sentence. A place with no homes and no
 * satellite offers is in a state this release doesn't carry yet: every
 * state it carries has satellite offers almost everywhere.
 */
export function precision({ place, satellite }: LookupAnswer): string {
  const homes = theHomes(place.homes);
  if (place.kind === "blockCell") {
    return `For ${homes} nearest this address, on its census block.`;
  }
  if (place.kind === "block") {
    return `For ${homes} on this address's census block.`;
  }
  if (place.homes === 0 && satellite.length === 0) {
    const state = STATES.find((s) => s.usps === place.state)?.name;
    return `The map doesn't have data for ${state ?? "this place"} yet.`;
  }
  if (place.homes === 0) return "The FCC's data has no homes here.";
  return `This address isn't on a census block with homes, so this is for ${homes} within ${cellArea(8)} of it.`;
}

function PlaceDetails({
  answer,
  filter,
}: {
  answer: LookupAnswer;
  filter: Filter;
}) {
  const { place, offers, nearby, satellite } = answer;
  const areaOnly = place.kind === "cell";
  // Compared, it keeps to the comparison's order, whose toggle is the comparison's.
  const shared = useComparedPanel()?.order;
  const [byPrice, setByPrice] = useState(false);
  const [satelliteOpen, setSatelliteOpen] = useSatelliteOpen();
  const lists = {
    filter,
    byPrice: shared?.byPrice ?? byPrice,
    order: shared?.rank,
  };
  return (
    <>
      <p className="text-sm">{precision(answer)}</p>
      {!shared && offers.length + nearby.length > 1 && (
        <SortToggle first="Fastest" byPrice={byPrice} onChange={setByPrice} />
      )}
      {!areaOnly && offers.length === 0 && (
        <p className="text-muted-foreground text-sm">
          No ground provider reports service for these homes.
        </p>
      )}
      {offers.length > 0 && (
        <OfferList offers={offers} of={place.homes} {...lists} />
      )}
      {areaOnly && nearby.length > 0 && (
        <CellIspList isps={nearby} of={place.homes} {...lists} />
      )}
      {!areaOnly && nearby.length > 0 && (
        <Section
          title="Nearby, not reported for these homes"
          count={nearby.length}
        >
          <CellIspList isps={nearby} of={null} {...lists} />
        </Section>
      )}
      {satellite.length > 0 && (
        <Section
          title="Satellite"
          count={satellite.length}
          open={satelliteOpen}
          onOpenChange={setSatelliteOpen}
        >
          <SatelliteList offers={satellite} {...lists} />
        </Section>
      )}
    </>
  );
}

/** Why an address couldn't be looked up, as its panel says it. */
export function problemOf(error: unknown): string {
  if (error instanceof ApiFailure && error.status === 429) {
    return "That's a lot of lookups in a minute. Try again shortly.";
  }
  return "This address couldn't be looked up right now. Try again in a moment.";
}

/** An address someone picked: what each provider reports for the homes there. */
export function PlacePanel({
  vintage,
  place,
  filter,
  asOf,
  onClose,
}: {
  vintage: string;
  place: Suggestion;
  filter: Filter;
  asOf?: string;
  onClose: () => void;
}) {
  const lookup = useQuery(
    lookupQuery(vintage, {
      lat: place.lat,
      lng: place.lng,
      ...(place.state ? { state: place.state } : {}),
    }),
  );
  return (
    <PanelShell title={place.name} detail={place.detail} onClose={onClose}>
      {/* The answer eases the panel from the placeholders' height to its own. */}
      <EaseHeight swap={lookup.data ?? lookup.isError}>
        {lookup.data ? (
          <div className="flex flex-col gap-3 transition-opacity duration-200 ease-out starting:opacity-0">
            <PlaceDetails answer={lookup.data} filter={filter} />
          </div>
        ) : lookup.isError ? (
          <p className="text-sm">{problemOf(lookup.error)}</p>
        ) : (
          <PanelSkeleton label="Looking up this address" />
        )}
      </EaseHeight>
      <FinePrint asOf={asOf} />
    </PanelShell>
  );
}
