import { GROUPS } from "@isp-map/core";
import { z } from "zod/mini";
import { vintageId } from "./map.ts";

/**
 * A place to look up: the point someone picked, sent in a POST's body so it
 * never lands in an address, a log or a browser's history. The address they
 * typed stays in the browser.
 */
export const lookupBody = z.object({
  lat: z.number().check(z.gte(-90), z.lte(90)),
  lng: z.number().check(z.gte(-180), z.lte(180)),
  /** The place's state, as Mapbox names it, for its satellite offers if the Census can't place it. */
  state: z.optional(z.string().check(z.regex(/^[A-Z]{2}$/))),
});

export type LookupBody = z.infer<typeof lookupBody>;

/** A cell's address: /v1/2025-06/cells/882a33aca9fffff, in hex as h3-js writes it. */
export const cellParams = z.object({
  vintage: vintageId,
  h3: z.string().check(z.regex(/^[0-9a-f]{15}$/)),
});

export type CellParams = z.infer<typeof cellParams>;

const ispRef = z.object({ id: z.number(), slug: z.string(), name: z.string() });

const group = z.enum(GROUPS);

/** A pair of tiers some homes reach together, and how many homes reach it. */
const tierHomes = z.object({
  down: z.number(),
  up: z.number(),
  homes: z.number(),
});

/**
 * What a provider offers over one group in a cell, as tiers: the best
 * download and upload any of its homes there reach, which can come from
 * different homes. High-latency service is kept apart, as the FCC reports
 * it.
 */
const tierOffer = z.object({
  group,
  lowLatency: z.boolean(),
  down: z.number(),
  up: z.number(),
  /** The cell's homes it offers this to. */
  homes: z.number(),
  /**
   * The fastest tiers some of those homes reach together, download first,
   * and how many homes reach them. A cell's answer is kept for good, so
   * one from before this was counted has none.
   */
  fastest: z.optional(tierHomes),
  /** Every slower pair of tiers the rest of them reach, the fastest first. Kept for good too, so an older answer has none. */
  slower: z.optional(z.array(tierHomes)),
});

/** A ground provider in a cell, from the cell's profile counts. */
export const cellIsp = z.object({
  isp: ispRef,
  /** The cell's homes it offers anything to. */
  homes: z.number(),
  /** The cell's homes where it meets the filter. Only a cell's own answer has it. */
  matched: z.optional(z.number()),
  offers: z.array(tierOffer),
});

export type CellIsp = z.infer<typeof cellIsp>;

/** One provider's offer over one technology, as reported for the homes at a place. */
export const placeOffer = z.object({
  /** The provider, named by the brand it reports for this technology. */
  isp: ispRef,
  /** The FCC's technology code. */
  tech: z.number(),
  /** Its group, or null for "Other". */
  group: z.nullable(group),
  /** The fastest it advertises there, in Mbps. */
  maxDown: z.number(),
  maxUp: z.number(),
  lowLatency: z.boolean(),
  /** The place's homes it reports this for. */
  homes: z.number(),
});

export type PlaceOffer = z.infer<typeof placeOffer>;

/** A satellite offer across the place's state. */
export const satelliteOffer = z.object({
  isp: ispRef,
  tech: z.number(),
  group: z.nullable(group),
  maxDown: z.number(),
  maxUp: z.number(),
  lowLatency: z.boolean(),
  /** The share of the state's homes it reports this for, 0 to 1. */
  share: z.number(),
});

export type SatelliteOffer = z.infer<typeof satelliteOffer>;

/** A state's satellite offers: /v1/2025-06/satellite/NC, by its USPS code. */
export const satelliteParams = z.object({
  vintage: vintageId,
  state: z.string().check(z.regex(/^[A-Z]{2}$/)),
});

export type SatelliteParams = z.infer<typeof satelliteParams>;

/** What /v1/{vintage}/satellite/{state} answers: each provider's offers there, the widest first. */
export const satelliteAnswer = z.array(satelliteOffer);

export type SatelliteAnswer = z.infer<typeof satelliteAnswer>;

/**
 * What the offers at a place are for. "blockCell": the homes of its census
 * block inside its cell, the finest the FCC's files go. "block": its whole
 * block, when none of the block's homes are in its cell. "cell": only the
 * cell around it, when the Census can't place it in a block with homes.
 */
export const placeKind = z.enum(["blockCell", "block", "cell"]);

export type PlaceKind = z.infer<typeof placeKind>;

/** What /v1/{vintage}/lookup answers. */
export const lookupAnswer = z.object({
  place: z.object({
    kind: placeKind,
    /** The homes the offers are for. */
    homes: z.number(),
    /** The 2020 census block, if the Census placed it in one. */
    block: z.nullable(z.string()),
    /** Its resolution-8 cell, in hex. */
    h3: z.string(),
    /** Its state's USPS code, if known. */
    state: z.nullable(z.string()),
  }),
  /** Ground offers for the place's homes, the fastest first. Empty for a "cell" place. */
  offers: z.array(placeOffer),
  /** Ground providers in its cell that report nothing for the place's homes. For a "cell" place, every one. */
  nearby: z.array(cellIsp),
  satellite: z.array(satelliteOffer),
});

export type LookupAnswer = z.infer<typeof lookupAnswer>;

/** What /v1/{vintage}/cells/{h3} answers: the cell, and every ground provider in it. */
export const cellAnswer = z.object({
  cell: z.object({
    h3: z.string(),
    resolution: z.number(),
    homes: z.number(),
    /** Homes that match the filter: for its ISP, if it names one. */
    matched: z.number(),
    /** Its outline, as [longitude, latitude] corners. */
    boundary: z.array(z.tuple([z.number(), z.number()])),
  }),
  isps: z.array(cellIsp),
});

export type CellAnswer = z.infer<typeof cellAnswer>;
