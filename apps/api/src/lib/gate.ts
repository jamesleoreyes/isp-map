/** How many builds may run at once, and how long the rest may wait. */
export type GateLimits = {
  /** Builds that may run at once. */
  open: number;
  /** Builds that may wait for a turn. One more is refused at once. */
  queue: number;
  /** How long a build may wait for its turn, in ms, before it's refused. */
  waitMs: number;
};

/** Why a build got no turn: the queue was full, the wait too long, or nobody wants it now. */
export type RefusedWhy = "full" | "slow" | "gone";

export class Refused extends Error {
  readonly why: RefusedWhy;

  constructor(why: RefusedWhy) {
    super(`The build was refused: ${why}.`);
    this.name = "Refused";
    this.why = why;
  }
}

export type Gate = {
  /**
   * Runs `work` once a turn is free. Refuses, with Refused, when the queue
   * is full, when the wait passes `waitMs`, or when `signal` aborts first.
   * Work that has started always runs to its end.
   */
  run<T>(work: () => Promise<T>, signal?: AbortSignal): Promise<T>;
};

/**
 * A few builds at once, the rest in turn. A build holds one of the
 * database's connections while it runs, so a burst of tiles can't take them
 * all from the requests that need only one quick query.
 */
export function createGate({ open, queue, waitMs }: GateLimits): Gate {
  let running = 0;
  const waiting: (() => void)[] = [];

  function next() {
    while (running < open && waiting.length > 0) waiting.shift()?.();
  }

  async function go<T>(work: () => Promise<T>): Promise<T> {
    running += 1;
    try {
      return await work();
    } finally {
      running -= 1;
      next();
    }
  }

  function wait<T>(work: () => Promise<T>, signal?: AbortSignal): Promise<T> {
    return new Promise((resolve, reject) => {
      const start = () => {
        settle();
        go(work).then(resolve, reject);
      };
      const leave = (why: RefusedWhy) => {
        const at = waiting.indexOf(start);
        if (at >= 0) waiting.splice(at, 1);
        settle();
        reject(new Refused(why));
      };
      const timer = setTimeout(() => leave("slow"), waitMs);
      const onAbort = () => leave("gone");
      const settle = () => {
        clearTimeout(timer);
        signal?.removeEventListener("abort", onAbort);
      };
      signal?.addEventListener("abort", onAbort, { once: true });
      waiting.push(start);
    });
  }

  return {
    run(work, signal) {
      if (signal?.aborted) return Promise.reject(new Refused("gone"));
      if (running < open && waiting.length === 0) return go(work);
      if (waiting.length >= queue) return Promise.reject(new Refused("full"));
      return wait(work, signal);
    },
  };
}
