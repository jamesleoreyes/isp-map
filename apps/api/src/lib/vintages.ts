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
export type Servable = { id: string; schema: string; asOf: string };

/** A provider as an answer names it. */
export type IspRef = { id: number; slug: string; name: string };

/** Names a provider: by the brand it reports for a technology, if one is given, else its own name. */
export type Namer = (ispId: number, tech?: number) => IspRef;

export type VintageCache = {
  /** The live vintage, asked for again after a minute. */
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
  return { id: vintage.id, schema: vintage.schemaName, asOf: vintage.asOf };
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

export function createVintageCache(db: Db): VintageCache {
  let active: { value: Servable | null; until: number } | null = null;
  const found = new Map<string, Servable>();
  const ispsOf = keptPerSchema((schema) => listIsps(db, schema));
  const namerOf = keptPerSchema(async (schema) =>
    makeNamer(await ispsOf(schema), await listIspBrands(db, schema)),
  );

  return {
    async active() {
      if (active && active.until > Date.now()) return active.value;
      const value = servable(await activeVintage(db));
      active = { value, until: Date.now() + ACTIVE_FOR_MS };
      return value;
    },
    async find(id) {
      const known = found.get(id);
      if (known) return known;
      const value = servable(await findVintage(db, id));
      if (value) found.set(id, value);
      return value;
    },
    isps: ispsOf,
    async ispBySlug(schema, slug) {
      return (await ispsOf(schema)).find((isp) => isp.slug === slug) ?? null;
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
