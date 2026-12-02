import type { Coloring } from "./map-colors";

/**
 * The map keeps two copies of the coverage source, so a new filter never
 * blanks it. Mapbox drops a source's tiles the moment its address changes,
 * so the new address loads into the copy out of sight. Once its tiles are
 * in, the two trade places: the new copy fades in over the old one, or the
 * old fades out over the new, so each cell's color eases into its next.
 * Each copy keeps the coloring it was asked with, so the one fading out
 * never takes the new one's colors over its old tiles.
 */

/** The layer every tile carries (mvt.ts in the API). */
export const CELLS_LAYER = "cells";

/** How long the cells take to ease into their new colors, in milliseconds. */
export const FADE_MS = 300;

export type Copy = "a" | "b";

export const COPIES: readonly Copy[] = ["a", "b"];

/** The copy drawn over the other: b's layers are added after a's, so they sit above them. */
export const TOP: Copy = "b";

/** What a copy shows: its tiles, and what their colors stand for. */
export type Look = { tiles: string; coloring: Coloring };

export type CoverageBuffer = {
  /** The copy on show. */
  front: Copy;
  /** What each copy shows, or null until it is first needed. */
  looks: Readonly<Record<Copy, Look | null>>;
  /** Whether the copy out of sight is loading the next look. */
  loading: boolean;
  /** Whether the copy out of sight is still drawn, fading out or under the new one. */
  fading: boolean;
  /** A look asked for while the copies fade, which loads once they're done. */
  next: Look | null;
};

/** What a copy is doing: on show, fading in or out, loading out of sight, or hidden. */
export type CopyState = "front" | "entering" | "leaving" | "loading" | "idle";

/** The source and layer ids of one copy. */
export function copyIds(copy: Copy) {
  return {
    source: `coverage-${copy}`,
    fill: `coverage-${copy}-fill`,
    outline: `coverage-${copy}-outline`,
    flash: `coverage-${copy}-flash`,
    flashOutline: `coverage-${copy}-flash-outline`,
    focus: `coverage-${copy}-focus`,
  };
}

/** Whether two looks draw the same cells in the same colors. */
export function sameLook(a: Look | null, b: Look | null): boolean {
  if (!a || !b) return a === b;
  return (
    a.tiles === b.tiles &&
    a.coloring.by === b.coloring.by &&
    a.coloring.minDown === b.coloring.minDown
  );
}

/** The copy out of sight. */
export function backOf(buffer: CoverageBuffer): Copy {
  return buffer.front === "a" ? "b" : "a";
}

export function copyState(buffer: CoverageBuffer, copy: Copy): CopyState {
  if (copy === buffer.front) return buffer.fading ? "entering" : "front";
  if (buffer.loading) return "loading";
  return buffer.fading ? "leaving" : "idle";
}

export function startBuffer(look: Look): CoverageBuffer {
  return {
    front: "a",
    looks: { a: look, b: null },
    loading: false,
    fading: false,
    next: null,
  };
}

/** The buffer with the copies' places traded, the old front left fading. */
function trade(buffer: CoverageBuffer): CoverageBuffer {
  return { ...buffer, front: backOf(buffer), loading: false, fading: true };
}

/**
 * The buffer once the map is asked to show `look`. While the copies fade,
 * the one fading out comes straight back if it's asked for again, and a
 * look waiting for the fade is dropped, since it's no longer the latest;
 * any other look waits for the fade to end.
 */
export function requestLook(
  buffer: CoverageBuffer,
  look: Look,
): CoverageBuffer {
  const back = backOf(buffer);
  if (sameLook(look, buffer.looks[buffer.front])) {
    if (buffer.loading) return { ...buffer, loading: false };
    return buffer.next ? { ...buffer, next: null } : buffer;
  }
  if (buffer.fading) {
    if (sameLook(look, buffer.looks[back]))
      return { ...trade(buffer), next: null };
    return sameLook(look, buffer.next) ? buffer : { ...buffer, next: look };
  }
  if (buffer.loading && sameLook(look, buffer.looks[back])) return buffer;
  return { ...buffer, looks: { ...buffer.looks, [back]: look }, loading: true };
}

/** The buffer once the copy out of sight has every tile in view: it goes on show. */
export function swapBuffer(buffer: CoverageBuffer): CoverageBuffer {
  return buffer.loading ? trade(buffer) : buffer;
}

/** The buffer once the fade is over: the old copy hides, and a look asked for meanwhile loads. */
export function settleBuffer(buffer: CoverageBuffer): CoverageBuffer {
  if (!buffer.fading) return buffer;
  const settled = { ...buffer, fading: false, next: null };
  return buffer.next ? requestLook(settled, buffer.next) : settled;
}
