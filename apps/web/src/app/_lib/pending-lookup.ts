/**
 * The one lookup a pick waits on, such as the address of a house number
 * someone clicked. Starting another, or calling it off, aborts it, so its
 * answer can't land after something else was picked or closed.
 */
export function pendingLookup() {
  let current: AbortController | null = null;
  const callOff = () => {
    current?.abort();
    current = null;
  };
  return {
    callOff,
    /** Calls off the last lookup and starts another, whose answer counts while its signal isn't aborted. */
    start: (): AbortSignal => {
      callOff();
      current = new AbortController();
      return current.signal;
    },
  };
}
