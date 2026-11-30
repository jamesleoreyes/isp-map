/**
 * The least recently used entries go first once the cache holds more than
 * its bytes. Tiles are cached by their address, which names the vintage,
 * and a vintage never changes, so nothing is ever stale.
 */
export type ByteCache = {
  get: (key: string) => Uint8Array | undefined;
  set: (key: string, value: Uint8Array) => void;
  readonly bytes: number;
};

export function createByteCache(maxBytes: number): ByteCache {
  const entries = new Map<string, Uint8Array>();
  let bytes = 0;
  return {
    get(key) {
      const value = entries.get(key);
      if (value === undefined) return undefined;
      entries.delete(key);
      entries.set(key, value);
      return value;
    },
    set(key, value) {
      if (value.byteLength > maxBytes) return;
      const old = entries.get(key);
      if (old) {
        bytes -= old.byteLength;
        entries.delete(key);
      }
      entries.set(key, value);
      bytes += value.byteLength;
      for (const [oldest, entry] of entries) {
        if (bytes <= maxBytes) break;
        entries.delete(oldest);
        bytes -= entry.byteLength;
      }
    },
    get bytes() {
      return bytes;
    },
  };
}
