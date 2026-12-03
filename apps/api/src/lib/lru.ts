/**
 * Keeps the entries used most recently, up to a total size: each entry
 * counts as `sizeOf(value)`, or one apiece. What a vintage answers never
 * changes, so nothing kept is ever stale.
 */
export type Lru<T> = {
  get: (key: string) => T | undefined;
  set: (key: string, value: T) => void;
  /** The total size of what is kept. */
  readonly size: number;
};

export function createLru<T>(
  maxSize: number,
  sizeOf: (value: T) => number = () => 1,
): Lru<T> {
  const entries = new Map<string, { value: T; size: number }>();
  let size = 0;
  return {
    get(key) {
      const entry = entries.get(key);
      if (entry === undefined) return undefined;
      entries.delete(key);
      entries.set(key, entry);
      return entry.value;
    },
    set(key, value) {
      const entrySize = sizeOf(value);
      if (entrySize > maxSize) return;
      const old = entries.get(key);
      if (old) {
        size -= old.size;
        entries.delete(key);
      }
      entries.set(key, { value, size: entrySize });
      size += entrySize;
      for (const [oldest, entry] of entries) {
        if (size <= maxSize) break;
        entries.delete(oldest);
        size -= entry.size;
      }
    },
    get size() {
      return size;
    },
  };
}
