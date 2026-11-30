import { sql } from "drizzle-orm";
import type { Db } from "../client.ts";
import { queryRows, schemaId } from "../rows.ts";

/**
 * What one ground provider reports over one technology in a unit: the part
 * of a census block inside one resolution-8 cell. Provider 0's row holds
 * the unit's homes, with no speeds.
 */
export type BlockOffer = {
  /** The unit's cell, in hex as h3-js writes it. */
  h3: string;
  ispId: number;
  tech: number;
  /** The fastest it advertises to any home in the unit, in Mbps. */
  maxDown: number | null;
  maxUp: number | null;
  /** Whether every one of these offers is low latency. */
  lowLatency: boolean | null;
  /** The unit's homes it reports this for. */
  homes: number;
};

/** Every unit of a census block, with what each ground provider reports in it. */
export async function blockOffers(
  db: Db,
  schema: string,
  block: string,
): Promise<BlockOffer[]> {
  const s = schemaId(schema);
  const rows = await queryRows<{
    h3: string;
    isp_id: number;
    tech: number;
    max_down: number | null;
    max_up: number | null;
    low_latency: boolean | null;
    homes: number;
  }>(
    db,
    sql`
      SELECT to_hex(h3) AS h3, isp_id, tech, max_down, max_up, low_latency, homes
      FROM ${s}.block_offers
      WHERE block_geoid = ${block}::bigint
      ORDER BY h3, isp_id, tech
    `,
  );
  return rows.map((row) => ({
    h3: row.h3,
    ispId: Number(row.isp_id),
    tech: Number(row.tech),
    maxDown: row.max_down === null ? null : Number(row.max_down),
    maxUp: row.max_up === null ? null : Number(row.max_up),
    lowLatency: row.low_latency,
    homes: Number(row.homes),
  }));
}

/** How many of a cell's homes have one profile, for one provider or (0) every provider together. */
export type CellProfile = { ispId: number; profile: number; homes: number };

/** A cell's profile counts, for every provider together and each ground provider alone. */
export async function cellProfiles(
  db: Db,
  schema: string,
  /** The cell, in hex as h3-js writes it. */
  h3: string,
): Promise<CellProfile[]> {
  const s = schemaId(schema);
  const id = BigInt(`0x${h3}`).toString();
  const rows = await queryRows<{
    isp_id: number;
    profile: string;
    homes: number;
  }>(
    db,
    sql`
      SELECT isp_id, profile::text AS profile, homes
      FROM ${s}.coverage
      WHERE h3 = ${id}::bigint
    `,
  );
  // A profile is 48 bits, which a number holds exactly.
  return rows.map((row) => ({
    ispId: Number(row.isp_id),
    profile: Number(row.profile),
    homes: Number(row.homes),
  }));
}

/** A satellite provider's offer over one technology across a state. */
export type SatelliteOffer = {
  ispId: number;
  tech: number;
  maxDown: number | null;
  maxUp: number | null;
  lowLatency: boolean | null;
  homes: number;
  /** The share of the state's homes it reports this for, 0 to 1. */
  share: number;
};

/** What each satellite provider reports in a state, the widest first. */
export async function satelliteOffers(
  db: Db,
  schema: string,
  /** The state's USPS code, like NC. */
  state: string,
): Promise<SatelliteOffer[]> {
  const s = schemaId(schema);
  const rows = await queryRows<{
    isp_id: number;
    tech: number;
    max_down: number | null;
    max_up: number | null;
    low_latency: boolean | null;
    homes: number;
    share: number;
  }>(
    db,
    sql`
      SELECT isp_id, tech, max_down, max_up, low_latency, homes, share
      FROM ${s}.satellite_offers
      WHERE state = ${state}
      ORDER BY share DESC, isp_id, tech
    `,
  );
  return rows.map((row) => ({
    ispId: Number(row.isp_id),
    tech: Number(row.tech),
    maxDown: row.max_down === null ? null : Number(row.max_down),
    maxUp: row.max_up === null ? null : Number(row.max_up),
    lowLatency: row.low_latency,
    homes: Number(row.homes),
    share: Number(row.share),
  }));
}
