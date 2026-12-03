/** One caller's share of a run: what it settles to, and whether another caller started it. */
export type Joined<T> = { result: Promise<T>; shared: boolean };

type Work<T> = (signal: AbortSignal, markStarted: () => void) => Promise<T>;

export type SingleFlight = {
  /**
   * Runs `work` for `key`, or joins the run already going for it. The run
   * can give up its turn if every caller leaves while it waits. Once it
   * calls `markStarted`, later callers can join it until it settles.
   */
  join<T>(key: string, work: Work<T>, signal?: AbortSignal): Joined<T>;
};

type Flight = {
  result: Promise<unknown>;
  callers: number;
  controller: AbortController;
  started: () => boolean;
};

/** Callers asking for the same key at once share one run. */
export function createSingleFlight(): SingleFlight {
  const flights = new Map<string, Flight>();

  function forget(key: string, flight: Flight) {
    if (flights.get(key) === flight) flights.delete(key);
  }

  function start(key: string, work: Work<unknown>) {
    const controller = new AbortController();
    let started = false;
    const flight: Flight = {
      result: work(controller.signal, () => {
        started = true;
      }),
      started: () => started,
      callers: 0,
      controller,
    };
    flights.set(key, flight);
    const done = () => forget(key, flight);
    flight.result.then(done, done);
    return flight;
  }

  return {
    join<T>(key: string, work: Work<T>, signal?: AbortSignal): Joined<T> {
      const running = flights.get(key);
      const flight = running ?? start(key, work);
      flight.callers += 1;
      const leave = () => {
        flight.callers -= 1;
        if (flight.callers > 0 || flight.started()) return;
        forget(key, flight);
        flight.controller.abort();
      };
      if (signal?.aborted) leave();
      else signal?.addEventListener("abort", leave, { once: true });
      return {
        result: flight.result as Promise<T>,
        shared: running !== undefined,
      };
    },
  };
}
