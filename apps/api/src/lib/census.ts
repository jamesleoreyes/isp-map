// The 2020 census block at a point, from the Census Bureau's geocoder: the
// block the FCC's files key every location to. Only the point is sent, and
// nothing is kept.

const CENSUS_URL =
  "https://geocoding.geo.census.gov/geocoder/geographies/coordinates";
// The 2020 blocks, which the FCC's files use, named outright so the next
// census can't change them underneath.
const VINTAGE = "Census2020_Current";
const BLOCKS = "Census Blocks";
const GEOID = /^\d{15}$/;

export type Point = { lat: number; lng: number };

/**
 * The 15-digit GEOID of the block at a point, or null where there is no
 * block, such as at sea. Throws when the Census can't answer in time.
 */
export type BlockFinder = (point: Point) => Promise<string | null>;

type CensusAnswer = {
  result?: { geographies?: Record<string, { GEOID?: unknown }[]> };
};

export function censusBlockFinder({
  timeoutMs = 5_000,
  fetch: get = globalThis.fetch,
}: {
  timeoutMs?: number;
  fetch?: typeof globalThis.fetch;
} = {}): BlockFinder {
  return async ({ lat, lng }) => {
    const url = new URL(CENSUS_URL);
    url.search = new URLSearchParams({
      x: String(lng),
      y: String(lat),
      benchmark: "Public_AR_Current",
      vintage: VINTAGE,
      layers: BLOCKS,
      format: "json",
    }).toString();
    const res = await get(url, { signal: AbortSignal.timeout(timeoutMs) });
    if (!res.ok) throw new Error(`The Census geocoder answered ${res.status}`);
    const body = (await res.json()) as CensusAnswer;
    const geoid = body.result?.geographies?.[BLOCKS]?.[0]?.GEOID;
    return typeof geoid === "string" && GEOID.test(geoid) ? geoid : null;
  };
}
