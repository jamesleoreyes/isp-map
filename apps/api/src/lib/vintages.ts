import {
  activeVintage,
  type Db,
  findVintage,
  type Isp,
  listIsps,
  type Vintage,
} from "@isp-map/db";

/** A vintage the API can serve: loaded, live now or before. */
export type Servable = { id: string; schema: string; asOf: string };

export type VintageCache = {
  /** The live vintage, asked for again after a minute. */
  active: () => Promise<Servable | null>;
  /** A vintage by its id, if it can be served. */
  find: (id: string) => Promise<Servable | null>;
  /** A vintage's ISPs, the most homes first. A vintage never changes, so they're kept. */
  isps: (schema: string) => Promise<Isp[]>;
  ispBySlug: (schema: string, slug: string) => Promise<Isp | null>;
};

const ACTIVE_FOR_MS = 60_000;

function servable(vintage: Vintage | null): Servable | null {
  if (!vintage || vintage.status === "loading") return null;
  return { id: vintage.id, schema: vintage.schemaName, asOf: vintage.asOf };
}

export function createVintageCache(db: Db): VintageCache {
  let active: { value: Servable | null; until: number } | null = null;
  const found = new Map<string, Servable>();
  const isps = new Map<string, Promise<Isp[]>>();

  const ispsOf = (schema: string) => {
    let list = isps.get(schema);
    if (!list) {
      list = listIsps(db, schema);
      list.catch(() => isps.delete(schema));
      isps.set(schema, list);
    }
    return list;
  };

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
  };
}
