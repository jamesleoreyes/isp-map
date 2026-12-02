import { createWriteStream } from "node:fs";
import { open, rename, rm } from "node:fs/promises";
import path from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import type { ReadableStream } from "node:stream/web";
import { setTimeout as delay } from "node:timers/promises";
import { parseZipName } from "./zips.ts";

/**
 * The FCC's public data API, for the Broadband Data Collection: which
 * releases there are, which files each one holds, and the files. It asks
 * for an account's email and the token from "Manage API Access"
 * (https://broadbandmap.fcc.gov/developer), and answers ten requests a
 * minute.
 */
const BASE = "https://broadbandmap.fcc.gov/api/public/map";

/** Ten requests a minute, with a little to spare. */
const SPACING_MS = 6_500;

/** Tries in all for a request the FCC was too busy for, or that the network lost. */
const ATTEMPTS = 5;

export type Credentials = { username: string; hashValue: string };

/** One of a release's files, as the FCC lists it. */
export type FccFile = {
  id: number;
  /** The zip's name, like bdc_37_Cable_fixed_broadband_J25_03feb2026.zip. */
  name: string;
  /** The state's FIPS code, like 37. */
  fips: string;
};

export type FccOptions = {
  fetch?: typeof fetch;
  sleep?: (ms: number) => Promise<unknown>;
  now?: () => number;
};

export type Fcc = {
  /** The days releases of availability data are as of, the newest first. */
  releases(): Promise<string[]>;
  /** Every state's fixed broadband files in a release, by location. */
  stateFiles(asOf: string): Promise<FccFile[]>;
  /** Saves a file into a folder and returns its path. */
  download(file: FccFile, dir: string): Promise<string>;
};

/** The account the FCC's API is asked with, from .env. Values are never printed. */
export function credentialsFrom(
  env: Record<string, string | undefined> = process.env,
): Credentials {
  const username = env.FCC_USERNAME?.trim();
  const hashValue = env.FCC_HASH_VALUE?.trim();
  if (!username || !hashValue) {
    throw new Error(
      "The FCC's API needs FCC_USERNAME and FCC_HASH_VALUE in .env. See .env.example.",
    );
  }
  return { username, hashValue };
}

/** A release's day from the FCC's answer, like 2025-12-31, or null if it isn't one. */
export function releaseDay(value: unknown): string | null {
  const day = String(value ?? "").slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(day) ? day : null;
}

/** The availability releases in listAsOfDates' answer, the newest first. */
export function releasesFrom(data: unknown): string[] {
  const rows = Array.isArray(data) ? data : [];
  const days = rows
    .filter((row) => row?.data_type === "availability")
    .map((row) => releaseDay(row?.as_of_date))
    .filter((day): day is string => day !== null);
  return [...new Set(days)].sort().reverse();
}

const MONTHS = "jan feb mar apr may jun jul aug sep oct nov dec".split(" ");

/** When a file was published, from its name's revision like 03feb2026, as yyyymmdd for comparing. */
export function revisionKey(revision: string): string {
  const month = MONTHS.indexOf(revision.slice(2, 5)) + 1;
  const pad = String(month).padStart(2, "0");
  return `${revision.slice(5)}${pad}${revision.slice(0, 2)}`;
}

/**
 * The files in listAvailabilityData's answer that the build reads: one
 * state's fixed broadband offers by location, as CSV, each named as the
 * build expects, and only the newest revision of each state's technology,
 * since two would count its offers twice. A name that isn't one is left
 * out, since it becomes a path on disk.
 */
export function stateFilesFrom(data: unknown): FccFile[] {
  const rows = Array.isArray(data) ? data : [];
  const newest = new Map<string, FccFile & { key: string }>();
  for (const row of rows) {
    if (row?.file_type !== "csv") continue;
    const base = String(row?.file_name ?? "");
    const name = base.endsWith(".zip") ? base : `${base}.zip`;
    const parsed = parseZipName(name);
    const id = Number(row?.file_id);
    if (!parsed || !Number.isSafeInteger(id)) continue;
    const slot = `${parsed.fips}/${parsed.technology}`;
    const key = revisionKey(parsed.revision);
    const held = newest.get(slot);
    if (!held || key > held.key) {
      newest.set(slot, { id, name, fips: parsed.fips, key });
    }
  }
  return [...newest.values()]
    .map(({ id, name, fips }) => ({ id, name, fips }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

/** Whether an answer is worth asking for again: the FCC was busy, or failed. */
function isTransient(status: number): boolean {
  return status === 429 || status >= 500;
}

/** Why the FCC turned a request down, without the credentials or its body. */
function refusal(status: number, what: string): Error {
  if (status === 401 || status === 403) {
    return new Error(
      "The FCC refused the account in .env (FCC_USERNAME, FCC_HASH_VALUE).",
    );
  }
  return new Error(`The FCC answered ${status} for ${what}.`);
}

/** Talks to the FCC's API at its pace, trying again when it's busy. */
export function createFcc(
  credentials: Credentials,
  options: FccOptions = {},
): Fcc {
  const request = options.fetch ?? fetch;
  const sleep = options.sleep ?? delay;
  const now = options.now ?? Date.now;
  const headers = {
    Accept: "application/json",
    "User-Agent": "isp-map-pipeline",
    username: credentials.username,
    hash_value: credentials.hashValue,
  };
  let next = 0;

  /** Waits for its turn, then asks, as often as it takes. */
  async function ask(url: string, what: string): Promise<Response> {
    for (let attempt = 1; ; attempt += 1) {
      const wait = next - now();
      if (wait > 0) await sleep(wait);
      next = now() + SPACING_MS;
      const response = await request(url, { headers }).catch(() => null);
      if (response?.ok) return response;
      const status = response?.status ?? 0;
      if (attempt >= ATTEMPTS || (response && !isTransient(status))) {
        await response?.body?.cancel();
        throw refusal(status, what);
      }
      await response?.body?.cancel();
      await sleep(attempt * 15_000);
    }
  }

  async function data(url: string, what: string): Promise<unknown> {
    const body = (await (await ask(url, what)).json()) as { data?: unknown };
    return body.data;
  }

  return {
    async releases() {
      return releasesFrom(await data(`${BASE}/listAsOfDates`, "the releases"));
    },
    async stateFiles(asOf) {
      const query = new URLSearchParams({
        category: "State",
        subcategory: "Location Coverage",
        technology_type: "Fixed Broadband",
      });
      const url = `${BASE}/downloads/listAvailabilityData/${asOf}?${query}`;
      return stateFilesFrom(await data(url, `the files of ${asOf}`));
    },
    async download(file, dir) {
      const url = `${BASE}/downloads/downloadFile/availability/${file.id}`;
      const response = await ask(url, file.name);
      return saveZip(response, path.join(dir, file.name));
    },
  };
}

/**
 * Writes a download beside where it belongs, checks that it's a zip, and
 * only then gives it its name, so a file cut short is never taken for a
 * whole one. The FCC's files are data: nothing in them is ever run.
 */
async function saveZip(response: Response, to: string): Promise<string> {
  const part = `${to}.part`;
  if (!response.body) throw new Error(`The FCC sent nothing for ${to}.`);
  try {
    const body = Readable.fromWeb(response.body as ReadableStream);
    await pipeline(body, createWriteStream(part));
    if (!(await isZip(part))) {
      throw new Error(`The FCC's ${path.basename(to)} isn't a zip.`);
    }
    await rename(part, to);
    return to;
  } finally {
    await rm(part, { force: true });
  }
}

/** Whether a file starts the way every zip does. */
async function isZip(file: string): Promise<boolean> {
  const handle = await open(file, "r");
  try {
    const { buffer, bytesRead } = await handle.read(Buffer.alloc(4), 0, 4, 0);
    return bytesRead === 4 && buffer.readUInt32LE(0) === 0x04034b50;
  } finally {
    await handle.close();
  }
}
