/**
 * The map's word that it has settled, for what must wait for it, such as a
 * change of theme waiting for the new basemap to be drawn. There's one map
 * on the page, so its listeners live here.
 */
const waiting = new Set<() => void>();

/** Called each time the map settles, with nothing left to load or move. */
export function mapSettled(): void {
  for (const done of [...waiting]) done();
}

/** Resolves the next time the map settles, or after `ms`, whichever is first. */
export function nextSettle(ms: number): Promise<void> {
  return new Promise((resolve) => {
    const done = () => {
      clearTimeout(timer);
      waiting.delete(done);
      resolve();
    };
    const timer = setTimeout(done, ms);
    waiting.add(done);
  });
}
