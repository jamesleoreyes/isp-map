import {
  DOWN_THRESHOLDS,
  type Filter,
  filterFromParams,
  TECH_CHOICES,
  UP_THRESHOLDS,
} from "@isp-map/core";
import { z } from "zod/mini";

/** A vintage in an address: its as-of month, like 2025-06. */
export const vintageId = z.string().check(z.regex(/^\d{4}-(0[1-9]|1[0-2])$/));

export const vintageParams = z.object({ vintage: vintageId });

const TECH_CODE = "(?:fiber|cable|fw|dsl|sat)";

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
    isp: z.optional(
      z.string().check(z.regex(/^(?:[a-z0-9]+(?:-[a-z0-9]+)*)?$/)),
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

export { TECH_CHOICES };
