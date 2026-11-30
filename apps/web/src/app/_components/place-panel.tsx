"use client";

import { type Filter, STATES } from "@isp-map/core";
import type { LookupAnswer } from "@isp-map/validation";
import { useQuery } from "@tanstack/react-query";
import { ApiFailure, lookupQuery } from "../_lib/api";
import type { Suggestion } from "../_lib/geocode";
import { cellArea, theHomes } from "../_lib/offers";
import {
  CellIspRow,
  FinePrint,
  Loading,
  OfferRow,
  PanelShell,
  SatelliteRow,
  Section,
} from "./panel-parts";

/**
 * What the offers are for, in a sentence. A place with no homes and no
 * satellite offers is in a state this release doesn't carry yet: every
 * state it carries has satellite offers almost everywhere.
 */
function precision({ place, satellite }: LookupAnswer): string {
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
  return (
    <>
      <p className="text-sm">{precision(answer)}</p>
      {!areaOnly && offers.length === 0 && (
        <p className="text-muted-foreground text-sm">
          No ground provider reports service for these homes.
        </p>
      )}
      {offers.length > 0 && (
        <ul className="divide-y">
          {offers.map((offer) => (
            <OfferRow
              key={`${offer.isp.id}-${offer.tech}`}
              offer={offer}
              of={place.homes}
              filter={filter}
            />
          ))}
        </ul>
      )}
      {areaOnly && nearby.length > 0 && (
        <ul className="divide-y">
          {nearby.map((isp) => (
            <CellIspRow
              key={isp.isp.id}
              isp={isp}
              of={place.homes}
              filter={filter}
            />
          ))}
        </ul>
      )}
      {!areaOnly && nearby.length > 0 && (
        <Section
          title="Nearby, not reported for these homes"
          count={nearby.length}
        >
          {nearby.map((isp) => (
            <CellIspRow key={isp.isp.id} isp={isp} of={null} filter={filter} />
          ))}
        </Section>
      )}
      {satellite.length > 0 && (
        <Section title="Satellite" count={satellite.length}>
          {satellite.map((offer) => (
            <SatelliteRow
              key={`${offer.isp.id}-${offer.tech}`}
              offer={offer}
              filter={filter}
            />
          ))}
        </Section>
      )}
    </>
  );
}

function problemOf(error: unknown): string {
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
      {lookup.data ? (
        <PlaceDetails answer={lookup.data} filter={filter} />
      ) : lookup.isError ? (
        <p className="text-sm">{problemOf(lookup.error)}</p>
      ) : (
        <Loading label="Looking up this address" />
      )}
      <FinePrint asOf={asOf} />
    </PanelShell>
  );
}
