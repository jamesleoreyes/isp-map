import { createHash } from "node:crypto";
import { createWriteStream } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { pipeline } from "node:stream/promises";
import { createGunzip } from "node:zlib";
import {
  type Db,
  type SnapshotManifest,
  snapshotChunks,
  snapshotManifest,
} from "@isp-map/db";
import type { Servable } from "../vintages.ts";
import { SnapshotClient } from "./client.ts";

async function unpack(
  db: Db,
  manifest: SnapshotManifest,
  file: string,
  signal: AbortSignal,
) {
  let bytes = 0;
  const hash = createHash("sha256");
  await pipeline(
    snapshotChunks(db, manifest),
    createGunzip(),
    async function* (source) {
      for await (const chunk of source) {
        bytes += chunk.length;
        if (bytes > manifest.rawBytes) throw new Error("Oversized snapshot");
        hash.update(chunk);
        yield chunk;
      }
    },
    createWriteStream(file, { flags: "wx" }),
    { signal },
  );
  if (bytes !== manifest.rawBytes || hash.digest("hex") !== manifest.sha256)
    throw new Error("Invalid snapshot checksum");
}

export async function loadSnapshot(
  db: Db,
  vintage: Servable,
  signal: AbortSignal,
  onFailure: () => void,
) {
  const manifest = await snapshotManifest(db, vintage.id, vintage.fingerprint);
  if (!manifest) return null;
  const dir = await mkdtemp(path.join(tmpdir(), "isp-provider-"));
  const file = path.join(dir, "data");
  let client: SnapshotClient | undefined;
  try {
    await unpack(db, manifest, file, signal);
    client = new SnapshotClient(file, onFailure);
    await client.ready;
    return { client, dir, bytes: manifest.compressedBytes };
  } catch (error) {
    await client?.close();
    await rm(dir, { recursive: true, force: true });
    throw error;
  }
}
