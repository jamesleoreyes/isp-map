import { SNAPSHOT_VERSION } from "@isp-map/core";
import { and, eq } from "drizzle-orm";
import type { Db } from "../client.ts";
import {
  providerSnapshotChunks as chunks,
  providerSnapshots as snapshots,
  vintages,
} from "../schema/index.ts";

export const SNAPSHOT_CHUNK_BYTES = 1024 * 1024;
export type SnapshotManifest = typeof snapshots.$inferSelect;
type Publication = Omit<SnapshotManifest, "id">;

export async function snapshotManifest(
  db: Db,
  vintage: string,
  fingerprint: string,
) {
  const [row] = await db
    .select()
    .from(snapshots)
    .where(
      and(
        eq(snapshots.vintageId, vintage),
        eq(snapshots.fingerprint, fingerprint),
        eq(snapshots.version, SNAPSHOT_VERSION),
      ),
    );
  return row;
}

function partLength(bytes: number, part: number) {
  return Math.min(SNAPSHOT_CHUNK_BYTES, bytes - part * SNAPSHOT_CHUNK_BYTES);
}

/** Reads at most one MiB at a time, in a stable, immutable manifest. */
export async function* snapshotChunks(db: Db, manifest: SnapshotManifest) {
  for (
    let part = 0;
    part * SNAPSHOT_CHUNK_BYTES < manifest.compressedBytes;
    part++
  ) {
    const [row] = await db
      .select({ payload: chunks.payload })
      .from(chunks)
      .where(and(eq(chunks.snapshotId, manifest.id), eq(chunks.part, part)));
    if (row?.payload.length !== partLength(manifest.compressedBytes, part)) {
      throw new Error("Incomplete provider snapshot");
    }
    yield Buffer.from(row.payload);
  }
}

/** A conflict waits for the other publication's transaction before comparing its digest. */
export async function publishSnapshot(
  db: Db,
  manifest: Publication,
  source: AsyncIterable<Buffer>,
) {
  await db.transaction(async (tx) => {
    const [vintage] = await tx
      .select()
      .from(vintages)
      .where(eq(vintages.id, manifest.vintageId))
      .for("share");
    if (vintage?.filesFingerprint !== manifest.fingerprint)
      throw new Error("Snapshot FCC files do not match this vintage");
    const [added] = await tx
      .insert(snapshots)
      .values(manifest)
      .onConflictDoNothing()
      .returning();
    if (!added) {
      const existing = await snapshotManifest(
        tx,
        manifest.vintageId,
        manifest.fingerprint,
      );
      if (existing?.sha256 !== manifest.sha256)
        throw new Error(
          "Different snapshot already published for this vintage and format",
        );
      return;
    }
    let part = 0;
    for await (const payload of source) {
      if (
        !payload.length ||
        payload.length !== partLength(manifest.compressedBytes, part)
      )
        throw new Error("Invalid provider snapshot chunk size");
      await tx.insert(chunks).values({ snapshotId: added.id, part, payload });
      part++;
    }
    if (part !== Math.ceil(manifest.compressedBytes / SNAPSHOT_CHUNK_BYTES))
      throw new Error("Incomplete provider snapshot publication");
  });
}
