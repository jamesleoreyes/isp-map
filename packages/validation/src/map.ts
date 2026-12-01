import {
  DOWN_THRESHOLDS,
  type Filter,
  filterFromParams,
  MAX_FILTER_ISPS,
  UP_THRESHOLDS,
} from "@isp-map/core";
import { z } from "zod/mini";

/** A vintage in an address: its as-of month, like 2025-06. */
export const vintageId = z.string().check(z.regex(/^\d{4}-(0[1-9]|1[0-2])$/));

export const vintageParams = z.object({ vintage: vintageId });

const TECH_CODE = "(?:fiber|cable|fw|dsl|sat)";
const SLUG = "[a-z0-9]+(?:-[a-z0-9]+)*";

/** The filter as tile and cell addresses write it (packages/core, filter-params.ts). */
export const filterQuery = z.pipe(
  z.object({
    tech: z.optional(
      z.string().check(z.regex(new RegExp(`^${TECH_CODE}(?:,${TECH_CODE})*$`))),
    ),
    down: z.optional(
      z.enum(["any", ...DOWN_THRESHOLDS.slice(1).map(String)] as [string]),
    ),
    up: z.optional(
      z.enum(["any", ...UP_THRESHOLDS.slice(1).map(String)] as [string]),
    ),
    ll: z.optional(z.enum(["0", "1"])),
    // Up to MAX_FILTER_ISPS slugs, comma-separated.
    isp: z.optional(
      z
        .string()
        .check(
          z.regex(
            new RegExp(`^(?:${SLUG}(?:,${SLUG}){0,${MAX_FILTER_ISPS - 1}})?$`),
          ),
        ),
    ),
  }),
  z.transform(
    (query): Filter =>
      filterFromParams((key) => query[key as keyof typeof query]),
  ),
);

const tileNumber = z.pipe(
  z.string().check(z.regex(/^\d{1,7}$/)),
  z.transform(Number),
);

/** A tile's address: /v1/2025-06/tiles/{z}/{x}/{y}.mvt. Zooms past 16 are refused. */
export const tileParams = z
  .object({
    vintage: vintageId,
    z: tileNumber,
    x: tileNumber,
    y: z.pipe(
      z.string().check(z.regex(/^\d{1,7}\.mvt$/)),
      z.transform((file) => Number(file.slice(0, -4))),
    ),
  })
  .check(
    z.refine(
      ({ z: zoom, x, y }) => zoom <= 16 && x < 2 ** zoom && y < 2 ** zoom,
      "That tile isn't on the map.",
    ),
  );

export type TileParams = z.output<typeof tileParams>;

const DEGREES = String.raw`-?\d{1,3}(?:\.\d{1,8})?`;

/**
 * The map's view, as the ISP picker asks about it: its box in degrees,
 * written west,south,east,north, and its zoom, which picks the cells.
 */
export const areaQuery = z
  .pipe(
    z.object({
      bbox: z
        .string()
        .check(z.regex(new RegExp(`^${DEGREES}(?:,${DEGREES}){3}$`))),
      z: z.string().check(z.regex(/^\d{1,2}(?:\.\d{1,4})?$/)),
    }),
    z.transform(({ bbox, z: zoom }) => {
      const [west = 0, south = 0, east = 0, north = 0] = bbox
        .split(",")
        .map(Number);
      return { west, south, east, north, zoom: Number(zoom) };
    }),
  )
  .check(
    z.refine(
      (view) =>
        view.west >= -180 &&
        view.east <= 180 &&
        view.west < view.east &&
        view.south >= -90 &&
        view.north <= 90 &&
        view.south < view.north &&
        view.zoom <= 22,
      "That view isn't on the map.",
    ),
  );

export type AreaQuery = z.output<typeof areaQuery>;

/** What /v1/meta answers: the live release. */
export const metaAnswer = z.object({
  vintage: z.object({ id: z.string(), asOf: z.string() }),
});

export type MetaAnswer = z.infer<typeof metaAnswer>;

/** What /v1/{vintage}/isps answers: every ISP, the most homes first. */
export const ispsAnswer = z.array(
  z.object({
    id: z.number(),
    name: z.string(),
    slug: z.string(),
    homes: z.number(),
    groups: z.array(z.string()),
    isSatellite: z.boolean(),
  }),
);

export type IspsAnswer = z.infer<typeof ispsAnswer>;

/** What /v1/{vintage}/area/isps answers: the ground ISPs with homes in a view, the most first. */
export const areaIspsAnswer = z.array(
  z.object({ id: z.number(), homes: z.number() }),
);

export type AreaIspsAnswer = z.infer<typeof areaIspsAnswer>;
