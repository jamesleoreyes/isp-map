/**
 * The map keeps two copies of the coverage source, so a new filter never
 * blanks it. Mapbox drops a source's tiles the moment its address changes,
 * so the new address loads into the copy out of sight, and the two trade
 * places once its tiles are in.
 */

/** The layer every tile carries (mvt.ts in the API). */
export const CELLS_LAYER = "cells";

export type Copy = "a" | "b";

export const COPIES: readonly Copy[] = ["a", "b"];

export type CoverageBuffer = {
  /** The copy on show. */
  front: Copy;
  /** Each copy's tiles address, or null until it is first needed. */
  tiles: Readonly<Record<Copy, string | null>>;
  /** Whether the copy out of sight is loading the next address. */
  loading: boolean;
};

/** What a copy is doing: on show, loading out of sight, or hidden. */
export type CopyState = "front" | "loading" | "idle";

/** The source and layer ids of one copy. */
export function copyIds(copy: Copy) {
  return {
    source: `coverage-${copy}`,
    fill: `coverage-${copy}-fill`,
    outline: `coverage-${copy}-outline`,
  };
}

/** The copy out of sight. */
export function backOf(buffer: CoverageBuffer): Copy {
  return buffer.front === "a" ? "b" : "a";
}

export function copyState(buffer: CoverageBuffer, copy: Copy): CopyState {
  if (copy === buffer.front) return "front";
  return buffer.loading ? "loading" : "idle";
}

export function startBuffer(tiles: string): CoverageBuffer {
  return { front: "a", tiles: { a: tiles, b: null }, loading: false };
}

/** The buffer once the map is asked for the tiles at `tiles`. */
export function requestTiles(
  buffer: CoverageBuffer,
  tiles: string,
): CoverageBuffer {
  if (tiles === buffer.tiles[buffer.front]) {
    return buffer.loading ? { ...buffer, loading: false } : buffer;
  }
  const back = backOf(buffer);
  if (buffer.loading && buffer.tiles[back] === tiles) return buffer;
  return {
    ...buffer,
    tiles: { ...buffer.tiles, [back]: tiles },
    loading: true,
  };
}

/** The buffer once the copy out of sight has every tile in view: it goes on show. */
export function swapBuffer(buffer: CoverageBuffer): CoverageBuffer {
  if (!buffer.loading) return buffer;
  return { ...buffer, front: backOf(buffer), loading: false };
}
