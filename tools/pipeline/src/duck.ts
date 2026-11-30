import { readFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import {
  type DuckDBConnection,
  DuckDBInstance,
  type DuckDBValue,
} from "@duckdb/node-api";
import { bbMacros } from "./fragments.ts";
import { SQL_DIR } from "./paths.ts";

export type Duck = {
  connection: DuckDBConnection;
  close: () => void;
};

/**
 * An in-memory DuckDB that spills to disk when it must, with the h3
 * extension and the bb_match and bb_best macros loaded. Half the machine's memory, and all but two
 * of its cores, so the machine stays usable while a state builds.
 */
export async function openDuck(
  tempDirectory: string,
  options: { h3?: boolean } = {},
): Promise<Duck> {
  const gigabytes = Math.max(1, Math.floor(os.totalmem() / 2 ** 31));
  const instance = await DuckDBInstance.create(":memory:", {
    temp_directory: tempDirectory,
    memory_limit: `${gigabytes}GB`,
    threads: String(Math.max(1, os.availableParallelism() - 2)),
    preserve_insertion_order: "false",
  });
  const connection = await instance.connect();
  if (options.h3 !== false) {
    await connection.run("INSTALL h3 FROM community");
    await connection.run("LOAD h3");
  }
  for (const macro of bbMacros()) await connection.run(macro);
  return {
    connection,
    close: () => {
      connection.closeSync();
      instance.closeSync();
    },
  };
}

export type SqlParams = Readonly<Record<string, string>>;

/** Fills a template's {{placeholders}}, refusing any it has no value for. */
export function fillSql(template: string, params: SqlParams): string {
  return template.replace(/\{\{(\w+)\}\}/g, (_, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`SQL placeholder {{${key}}} has no value`);
    }
    return value;
  });
}

/** A string as a SQL literal. */
export function sqlString(value: string): string {
  return `'${value.replaceAll("'", "''")}'`;
}

/** Runs every statement in sql/<name>, in order. */
export async function runSqlFile(
  duck: Duck,
  name: string,
  params: SqlParams,
): Promise<void> {
  const template = await readFile(path.join(SQL_DIR, name), "utf8");
  const statements = await duck.connection.extractStatements(
    fillSql(template, params),
  );
  for (let i = 0; i < statements.count; i++) {
    const prepared = await statements.prepare(i);
    await prepared.run();
  }
}

export type Row = Record<string, number | string | boolean | null>;

function plain(value: DuckDBValue): number | string | boolean | null {
  if (value === null) return null;
  if (typeof value === "bigint") return Number(value);
  if (typeof value === "number" || typeof value === "boolean") return value;
  return String(value);
}

/** The rows a query returns, with big integers read as numbers (counts here stay far below 2^53). */
export async function queryRows(duck: Duck, sql: string): Promise<Row[]> {
  const reader = await duck.connection.runAndReadAll(sql);
  return reader.getRowObjects().map((row) => {
    const out: Row = {};
    for (const [key, value] of Object.entries(row)) out[key] = plain(value);
    return out;
  });
}

/** Runs sql/<name> (a single SELECT) and returns its rows. */
export async function querySqlFile(
  duck: Duck,
  name: string,
  params: SqlParams,
): Promise<Row[]> {
  const template = await readFile(path.join(SQL_DIR, name), "utf8");
  return queryRows(duck, fillSql(template, params));
}
