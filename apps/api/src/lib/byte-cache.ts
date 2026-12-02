import { createLru, type Lru } from "./lru.ts";

/**
 * Tiles, kept by their address, which names the vintage, up to a number of
 * bytes; the least recently used go first.
 */
export type ByteCache = Lru<Uint8Array>;

export function createByteCache(maxBytes: number): ByteCache {
  return createLru(maxBytes, (value) => value.byteLength);
}
