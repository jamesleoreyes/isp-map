import { createHash } from "node:crypto";
import { createReadStream, createWriteStream } from "node:fs";
import { mkdtemp, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { pipeline } from "node:stream/promises";
import { createGzip } from "node:zlib";
import {
  SNAPSHOT_RESOLUTIONS,
  SNAPSHOT_VERSION,
  type SnapshotHeader,
} from "@isp-map/core";
import { type Db, publishSnapshot, SNAPSHOT_CHUNK_BYTES } from "@isp-map/db";
import { type Duck, queryRows, sqlString } from "./duck.ts";
import type { BuildVintage } from "./vintage.ts";

function parquet(from: string, name: string) {
  return `read_parquet(${sqlString(path.join(from, `${name}.parquet`))})`;
}

// H3's cell-mode and resolution bits occupy the high byte; Parquet can skip
// whole row groups outside this contiguous id range.
function bounds(resolution: number) {
  const lo = BigInt(128 + resolution) << 52n;
  return `h3 >= ${lo} AND h3 < ${lo + (1n << 52n)}`;
}

async function cellLevel(duck: Duck, from: string, resolution: number) {
  const where = bounds(resolution);
  const rows = await queryRows(
    duck,
    `
    WITH counts AS (SELECT h3, count(*) AS n FROM ${parquet(from, "cell_mixes")} WHERE ${where} GROUP BY h3)
    SELECT lower(hex(c.h3)) AS hex, c.homes, coalesce(n, 0) AS mixes
    FROM ${parquet(from, "cells")} c LEFT JOIN counts USING(h3) WHERE ${where} ORDER BY c.h3`,
  );
  const cells: SnapshotHeader["levels"][number]["cells"] = rows.map((r) => [
    String(r.hex),
    Number(r.homes),
    Number(r.mixes),
  ]);
  return { resolution, cells };
}

async function header(duck: Duck, from: string): Promise<SnapshotHeader> {
  const mixes = parquet(from, "mixes");
  const groups = await queryRows(
    duck,
    `SELECT isp_id, profile, count(*) AS n FROM ${mixes} GROUP BY isp_id, profile ORDER BY isp_id,profile`,
  );
  const [row] = await queryRows(
    duck,
    `SELECT coalesce(max(mix_id),0) AS max FROM ${mixes}`,
  );
  const levels = [];
  for (const res of SNAPSHOT_RESOLUTIONS)
    levels.push(await cellLevel(duck, from, res));
  return {
    version: SNAPSHOT_VERSION,
    maxMix: Number(row?.max),
    groups: groups.map((r) => [
      Number(r.isp_id),
      Number(r.profile),
      Number(r.n),
    ]),
    levels,
  };
}

async function* words(duck: Duck, query: string) {
  const result = await duck.connection.stream(query);
  try {
    for await (const chunk of result) {
      const columns = chunk.getColumns();
      const bytes = Buffer.allocUnsafe(chunk.rowCount * columns.length * 4);
      let offset = 0;
      for (let i = 0; i < chunk.rowCount; i++) {
        for (const col of columns)
          offset = bytes.writeUInt32LE(Number(col[i]), offset);
      }
      yield bytes;
    }
  } finally {
    result.closeSync();
  }
}

async function* encode(duck: Duck, from: string) {
  const metadata = Buffer.from(JSON.stringify(await header(duck, from)));
  const length = Buffer.alloc(4);
  length.writeUInt32LE(metadata.length);
  yield length;
  yield metadata;
  yield* words(
    duck,
    `SELECT mix_id FROM ${parquet(from, "mixes")} ORDER BY isp_id,profile,mix_id`,
  );
  for (const res of SNAPSHOT_RESOLUTIONS) {
    yield* words(
      duck,
      `SELECT mix_id,homes FROM ${parquet(from, "cell_mixes")} WHERE ${bounds(res)} ORDER BY h3,mix_id`,
    );
  }
}

export async function publishBuildSnapshot(
  duck: Duck,
  db: Db,
  from: string,
  vintage: BuildVintage,
) {
  const dir = await mkdtemp(path.join(tmpdir(), "isp-provider-build-"));
  const file = path.join(dir, "snapshot.gz");
  const hash = createHash("sha256");
  let rawBytes = 0;
  try {
    await pipeline(
      async function* () {
        for await (const bytes of encode(duck, from)) {
          hash.update(bytes);
          rawBytes += bytes.length;
          yield bytes;
        }
      },
      createGzip({ level: 1 }),
      createWriteStream(file),
    );
    const manifest = {
      vintageId: vintage.id,
      fingerprint: vintage.fingerprint,
      version: SNAPSHOT_VERSION,
      sha256: hash.digest("hex"),
      rawBytes,
      compressedBytes: (await stat(file)).size,
    };
    const source = createReadStream(file, {
      highWaterMark: SNAPSHOT_CHUNK_BYTES,
    });
    try {
      await publishSnapshot(db, manifest, source);
    } finally {
      source.destroy();
    }
    console.log(
      `Published provider snapshot for ${vintage.id} (${manifest.compressedBytes} bytes).`,
    );
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}
