import { z } from "zod/mini";
import { type AreaNames, areaNamesOf, type Found } from "./area-names";
import { shortDetail } from "./place-text";
import { MAPBOX_TOKEN } from "./settings";

/**
 * Address search, and the names of what's at a point, from Mapbox's
 * geocoder. What someone types, and the points the map asks about, go to
 * Mapbox and nowhere else. What Mapbox answers stays in the page's memory:
 * it is never stored, sent to the API, or put in the page's address.
 */

/** What a place is: an address, a street, or an area, like a town or a ZIP code. */
export type PlaceKind = "address" | "street" | "area";

/** A place Mapbox suggests. */
export type Suggestion = {
  id: string;
  /** Its first line, like "1 East Edenton Street". */
  name: string;
  /** The rest, like "Raleigh, NC 27601". */
  detail: string;
  /** An address is looked up; anything wider is only shown on the map. */
  kind: PlaceKind;
  lng: number;
  lat: number;
  /** An area's bounds: west, south, east, north. */
  bbox: [number, number, number, number] | null;
  /** Its state's USPS code, like NC. */
  state: string | null;
};

const SEARCH_URL = "https://api.mapbox.com/search/geocode/v6/forward";
const TYPES = "address,street,neighborhood,locality,place,postcode";
// "520 N Bloodworth St" is an address; without this, Mapbox also offers
// streets that match one word of it, like one named "N".
const looksLikeAddress = (query: string) => /^\d/.test(query.trim());

// A place a feature is in, as its context names it.
const within = z.optional(z.object({ name: z.optional(z.string()) }));

const feature = z.object({
  id: z.string(),
  properties: z.object({
    feature_type: z.string(),
    name: z.string(),
    place_formatted: z.optional(z.string()),
    coordinates: z.object({ longitude: z.number(), latitude: z.number() }),
    bbox: z.optional(z.tuple([z.number(), z.number(), z.number(), z.number()])),
    context: z.optional(
      z.object({
        region: z.optional(z.object({ region_code: z.optional(z.string()) })),
        postcode: within,
        locality: within,
        place: within,
      }),
    ),
  }),
});

const answer = z.object({ features: z.array(feature) });

function kindOf(featureType: string): PlaceKind {
  if (featureType === "address" || featureType === "street") {
    return featureType;
  }
  return "area";
}

type Feature = z.infer<typeof feature>;

/** A feature's state, as its USPS code, from the region it's in. */
function stateOf(p: Feature["properties"]): string | null {
  const region = p.context?.region?.region_code ?? "";
  return /^[A-Z]{2}$/.test(region) ? region : null;
}

function suggestionOf({ id, properties: p }: Feature): Suggestion {
  const state = stateOf(p);
  const detail = (p.place_formatted ?? "").replace(/, United States$/, "");
  return {
    id,
    name: p.name,
    detail: shortDetail(detail, state),
    kind: kindOf(p.feature_type),
    lng: p.coordinates.longitude,
    lat: p.coordinates.latitude,
    bbox: p.bbox ?? null,
    state,
  };
}

/** Places in the US matching what someone has typed, the ones near `near` first. */
export async function searchPlaces(
  query: string,
  near: { lng: number; lat: number } | null,
  signal?: AbortSignal,
): Promise<Suggestion[]> {
  const params = new URLSearchParams({
    q: query,
    access_token: MAPBOX_TOKEN,
    country: "us",
    types: looksLikeAddress(query) ? "address" : TYPES,
    limit: "6",
    language: "en",
  });
  if (near) {
    params.set("proximity", `${near.lng.toFixed(3)},${near.lat.toFixed(3)}`);
  }
  const res = await fetch(`${SEARCH_URL}?${params}`, { signal });
  if (!res.ok) throw new Error(`Mapbox search answered ${res.status}`);
  return z.parse(answer, await res.json()).features.map(suggestionOf);
}

const REVERSE_URL = "https://api.mapbox.com/search/geocode/v6/reverse";

/**
 * What Mapbox's geocoder finds at a point, of the types asked for. The
 * point goes to Mapbox and nowhere else, and what comes back stays in the
 * page's memory, as a search's does.
 */
async function reverse(
  point: { lng: number; lat: number },
  asked: { types: string; limit?: string },
  signal?: AbortSignal,
): Promise<Feature[]> {
  const params = new URLSearchParams({
    longitude: point.lng.toFixed(6),
    latitude: point.lat.toFixed(6),
    access_token: MAPBOX_TOKEN,
    country: "us",
    language: "en",
    ...asked,
  });
  const res = await fetch(`${REVERSE_URL}?${params}`, { signal });
  if (!res.ok)
    throw new Error(`Mapbox reverse geocoding answered ${res.status}`);
  return z.parse(answer, await res.json()).features;
}

/** The address Mapbox's geocoder places nearest a home someone picked on the map. */
export async function placeAt(
  point: { lng: number; lat: number },
  type: "address",
  signal?: AbortSignal,
): Promise<Suggestion | null> {
  const [found] = await reverse(point, { types: type, limit: "1" }, signal);
  return found ? suggestionOf(found) : null;
}

function foundOf({ properties: p }: Feature): Found {
  const town = p.context?.place?.name ?? p.context?.locality?.name;
  return {
    type: p.feature_type,
    name: p.name,
    town: town ?? null,
    postcode: p.context?.postcode?.name ?? null,
    state: stateOf(p),
  };
}

/**
 * The names around a hexagon's middle, from one question: the
 * neighborhood it's in, if it's in one, and its postcode, which know its
 * town and state. Asked for two types and no limit, the geocoder gives at
 * most one place of each.
 */
export async function areaAt(
  point: { lng: number; lat: number },
  signal?: AbortSignal,
): Promise<AreaNames | null> {
  const found = await reverse(
    point,
    { types: "neighborhood,postcode" },
    signal,
  );
  return areaNamesOf(found.map(foundOf));
}
