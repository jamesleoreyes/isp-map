/** A length-prefixed UTF-8 JSON header followed by little-endian uint32 words.
 * First come mix ids in provider/profile order, then (mix id, homes) pairs in cell order. */
export const SNAPSHOT_VERSION = 1;
export const SNAPSHOT_RESOLUTIONS = [3, 4] as const;
export type SnapshotHeader = {
  version: number;
  maxMix: number;
  groups: [provider: number, profile: number, members: number][];
  levels: {
    resolution: number;
    cells: [h3: string, homes: number, mixes: number][];
  }[];
};
