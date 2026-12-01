import { bbBestSql, bbMatchSql } from "@isp-map/core";

/**
 * A vintage's tables, in a schema of its own (bdc_2025_06). They come from
 * this template rather than from migrations: the pipeline makes them, fills
 * them and adds their keys, and they never change after. The bb_match and
 * bb_best functions live in the schema too, written from packages/core, so
 * a vintage always reads its profiles with the layout it was built with.
 */

const VINTAGE_ID = /^(\d{4})-(0[1-9]|1[0-2])$/;
const VINTAGE_SCHEMA = /^bdc_\d{4}_\d{2}$/;

/** "2025-06" → "bdc_2025_06". Refuses anything else, so the name is safe in SQL. */
export function vintageSchema(id: string): string {
  const match = VINTAGE_ID.exec(id);
  if (!match) throw new Error(`Not a vintage id: "${id}"`);
  return `bdc_${match[1]}_${match[2]}`;
}

/** Checks a schema name, such as one read from public.vintages, before it goes into SQL. */
export function checkedSchema(name: string): string {
  if (!VINTAGE_SCHEMA.test(name)) {
    throw new Error(`Not a vintage schema: "${name}"`);
  }
  return name;
}

export const VINTAGE_TABLES = [
  "cells",
  "coverage",
  "block_offers",
  "satellite_offers",
  "isps",
  "isp_brands",
  "cell_mixes",
  "mixes",
] as const;

export type VintageTable = (typeof VINTAGE_TABLES)[number];

/** The empty tables and the functions. Keys and indexes wait until the rows are in. */
export function createVintageSql(schema: string): string[] {
  const s = checkedSchema(schema);
  return [
    `CREATE SCHEMA ${s}`,
    `CREATE TABLE ${s}.cells (h3 bigint NOT NULL, homes integer NOT NULL)`,
    `CREATE TABLE ${s}.coverage (
      h3 bigint NOT NULL, isp_id integer NOT NULL, profile bigint NOT NULL, homes integer NOT NULL)`,
    `CREATE TABLE ${s}.block_offers (
      block_geoid bigint NOT NULL, h3 bigint NOT NULL, isp_id integer NOT NULL, tech smallint NOT NULL,
      max_down real, max_up real, low_latency boolean, homes integer NOT NULL)`,
    `CREATE TABLE ${s}.satellite_offers (
      state text NOT NULL, isp_id integer NOT NULL, tech smallint NOT NULL,
      max_down real, max_up real, low_latency boolean, homes integer NOT NULL, share real NOT NULL)`,
    `CREATE TABLE ${s}.isps (
      isp_id integer NOT NULL, name text NOT NULL, slug text NOT NULL, reported_name text NOT NULL,
      homes bigint NOT NULL, group_mask integer NOT NULL, is_satellite boolean NOT NULL)`,
    `CREATE TABLE ${s}.isp_brands (
      isp_id integer NOT NULL, tech smallint NOT NULL, name text NOT NULL,
      reported_name text NOT NULL, homes bigint NOT NULL)`,
    `CREATE TABLE ${s}.cell_mixes (h3 bigint NOT NULL, mix_id integer NOT NULL, homes integer NOT NULL)`,
    `CREATE TABLE ${s}.mixes (mix_id integer NOT NULL, isp_id integer NOT NULL, profile bigint NOT NULL)`,
    `CREATE FUNCTION ${s}.bb_match(p bigint, mask integer, d integer, u integer)
      RETURNS boolean LANGUAGE sql IMMUTABLE PARALLEL SAFE
      RETURN (${bbMatchSql()})`,
    `CREATE FUNCTION ${s}.bb_best(p bigint, mask integer, u integer)
      RETURNS integer LANGUAGE sql IMMUTABLE PARALLEL SAFE
      RETURN (${bbBestSql()})::integer`,
  ];
}

/** Keys, indexes and statistics, once the rows are in. */
export function finishVintageSql(schema: string): string[] {
  const s = checkedSchema(schema);
  return [
    `ALTER TABLE ${s}.cells ADD PRIMARY KEY (h3)`,
    `ALTER TABLE ${s}.coverage ADD PRIMARY KEY (h3, isp_id, profile)`,
    `ALTER TABLE ${s}.block_offers ADD PRIMARY KEY (block_geoid, h3, isp_id, tech)`,
    `ALTER TABLE ${s}.satellite_offers ADD PRIMARY KEY (state, isp_id, tech)`,
    `ALTER TABLE ${s}.isps ADD PRIMARY KEY (isp_id)`,
    `CREATE UNIQUE INDEX isps_slug ON ${s}.isps (slug)`,
    `ALTER TABLE ${s}.isp_brands ADD PRIMARY KEY (isp_id, tech)`,
    `ALTER TABLE ${s}.cell_mixes ADD PRIMARY KEY (h3, mix_id)`,
    `ALTER TABLE ${s}.mixes ADD PRIMARY KEY (mix_id, isp_id)`,
    ...VINTAGE_TABLES.map((table) => `ANALYZE ${s}.${table}`),
  ];
}

/** Removes a vintage's schema and everything in it. Never the live one: check first. */
export function dropVintageSql(schema: string): string {
  return `DROP SCHEMA IF EXISTS ${checkedSchema(schema)} CASCADE`;
}
