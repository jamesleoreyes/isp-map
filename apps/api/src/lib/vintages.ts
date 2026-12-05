import type { Filter } from "@isp-map/core";
import {
  activeVintage,
  type Db,
  findVintage,
  type Isp,
  type IspBrand,
  listIspBrands,
  listIsps,
  type Vintage,
} from "@isp-map/db";

/** A vintage the API can serve: loaded, live now or before. */
export type Servable = {
  id: string;
  schema: string;
  fingerprint: string;
  asOf: string;
};

/** A provider as an answer names it. */
export type IspRef = { id: number; slug: string; name: string };

/** Names a provider: by the brand it reports for a technology, if one is given, else its own name. */
export type Namer = (ispId: number, tech?: number) => IspRef;

export type VintageCache = {
  /**
   * The live vintage. After a minute it's asked for again, while the one
   * known so far still answers, so only the first request waits on it.
   */
  active: () => Promise<Servable | null>;
  /** A vintage by its id, if it can be served. */
  find: (id: string) => Promise<Servable | null>;
  /** A vintage's ISPs, the most homes first. A vintage never changes, so they're kept. */
  isps: (schema: string) => Promise<Isp[]>;
  ispBySlug: (schema: string, slug: string) => Promise<Isp | null>;
  /** How a vintage's answers name its providers, kept like its ISPs. */
  namer: (schema: string) => Promise<Namer>;
};

const ACTIVE_FOR_MS = 60_000;

function servable(vintage: Vintage | null): Servable | null {
  if (!vintage || vintage.status === "loading") return null;
  return {
    id: vintage.id,
    schema: vintage.schemaName,
    fingerprint: vintage.filesFingerprint,
    asOf: vintage.asOf,
  };
}

function makeNamer(isps: readonly Isp[], brands: readonly IspBrand[]): Namer {
  const byId = new Map(isps.map((isp) => [isp.ispId, isp]));
  const byTech = new Map(
    brands.map((brand) => [`${brand.ispId}:${brand.tech}`, brand.name]),
  );
  return (ispId, tech) => {
    const isp = byId.get(ispId);
    const brand =
      tech === undefined ? undefined : byTech.get(`${ispId}:${tech}`);
    return {
      id: ispId,
      slug: isp?.slug ?? String(ispId),
      name: brand ?? isp?.name ?? `Provider ${ispId}`,
    };
  };
}

/** A promise kept per schema, forgotten if it fails so the next request tries again. */
function keptPerSchema<T>(load: (schema: string) => Promise<T>) {
  const kept = new Map<string, Promise<T>>();
  return (schema: string) => {
    let value = kept.get(schema);
    if (!value) {
      value = load(schema);
      value.catch(() => kept.delete(schema));
      kept.set(schema, value);
    }
    return value;
  };
}

/** The live vintage, asked for once a minute; a stale one answers while it's asked for again. */
function liveVintage(
  db: Db,
  now: () => number,
  observed?: (v: Servable | null) => void,
) {
  let known: { value: Servable | null; until: number } | null = null;
  let asking: Promise<Servable | null> | null = null;

  function ask(): Promise<Servable | null> {
    asking ??= activeVintage(db)
      .then((vintage) => {
        const value = servable(vintage);
        observed?.(value);
        known = { value, until: now() + ACTIVE_FOR_MS };
        return value;
      })
      .finally(() => {
        asking = null;
      });
    return asking;
  }

  return async (): Promise<Servable | null> => {
    if (!known) return ask();
    // A failed refresh leaves the stale value, and the next request tries again.
    if (known.until <= now()) ask().catch(() => {});
    return known.value;
  };
}

export function createVintageCache(
  db: Db,
  now: () => number = Date.now,
  observed?: (v: Servable | null) => void,
): VintageCache {
  const found = new Map<string, Servable>();
  const ispsOf = keptPerSchema((schema) => listIsps(db, schema));
  const slugsOf = keptPerSchema(
    async (schema) =>
      new Map((await ispsOf(schema)).map((isp) => [isp.slug, isp])),
  );
  const namerOf = keptPerSchema(async (schema) =>
    makeNamer(await ispsOf(schema), await listIspBrands(db, schema)),
  );

  return {
    active: liveVintage(db, now, observed),
    async find(id) {
      const known = found.get(id);
      if (known) return known;
      const value = servable(await findVintage(db, id));
      if (value) found.set(id, value);
      return value;
    },
    isps: ispsOf,
    async ispBySlug(schema, slug) {
      return (await slugsOf(schema)).get(slug) ?? null;
    },
    namer: namerOf,
  };
}

/** The ISPs a filter names, by id: none for every provider, null if the vintage lacks one. */
export async function filterIspIds(
  vintages: VintageCache,
  schema: string,
  filter: Filter,
): Promise<number[] | null> {
  const ids: number[] = [];
  for (const slug of filter.isps) {
    const isp = await vintages.ispBySlug(schema, slug);
    if (!isp) return null;
    ids.push(isp.ispId);
  }
  return ids;
}
