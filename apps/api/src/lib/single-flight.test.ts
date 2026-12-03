import assert from "node:assert/strict";
import { test } from "node:test";
import { buildOnce } from "./builds.ts";
import { createGate, Refused } from "./gate.ts";
import { createSingleFlight } from "./single-flight.ts";

function deferred<T>() {
  let resolve: (value: T) => void = () => {};
  let reject: (error: Error) => void = () => {};
  const promise = new Promise<T>((settle, fail) => {
    resolve = settle;
    reject = fail;
  });
  return { promise, resolve, reject };
}

test("callers asking for one key at once share one run", async () => {
  const flights = createSingleFlight();
  const hold = deferred<string>();
  let runs = 0;
  const work = () => {
    runs += 1;
    return hold.promise;
  };
  const first = flights.join("tile", work);
  const second = flights.join("tile", work);
  assert.equal(first.shared, false);
  assert.equal(second.shared, true);
  hold.resolve("built");
  assert.deepEqual(await Promise.all([first.result, second.result]), [
    "built",
    "built",
  ]);
  assert.equal(runs, 1);
  const later = flights.join("tile", async () => "again");
  assert.equal(later.shared, false, "a finished run isn't joined");
  assert.equal(await later.result, "again");
});

test("a waiting run's signal aborts once every caller has gone", async () => {
  const flights = createSingleFlight();
  const hold = deferred<void>();
  const one = new AbortController();
  const two = new AbortController();
  let signal: AbortSignal | undefined;
  flights.join(
    "tile",
    (given) => {
      signal = given;
      return hold.promise;
    },
    one.signal,
  );
  flights.join("tile", () => hold.promise, two.signal);
  one.abort();
  assert.equal(signal?.aborted, false, "one caller still waits");
  two.abort();
  assert.equal(signal?.aborted, true);
  const next = flights.join("tile", async () => "fresh");
  assert.equal(next.shared, false, "nobody joins a run nobody waits for");
  assert.equal(await next.result, "fresh");
  hold.resolve();
});

test("a failed run fails each caller, and the next caller starts over", async () => {
  const flights = createSingleFlight();
  const hold = deferred<string>();
  const first = flights.join("tile", () => hold.promise);
  const second = flights.join("tile", () => hold.promise);
  hold.reject(new Error("no database"));
  await assert.rejects(first.result, /no database/);
  await assert.rejects(second.result, /no database/);
  assert.equal(await flights.join("tile", async () => "ok").result, "ok");
});

test("a returning caller shares a running build and can replace a cancelled wait", async () => {
  const builds = {
    flights: createSingleFlight(),
    gate: createGate({ open: 1, queue: 1, waitMs: 1000 }),
  };
  const hold = deferred<void>();
  let runs = 0;
  const make = async () => {
    runs += 1;
    await hold.promise;
    return { value: runs, dbMs: 0, buildMs: 0 };
  };
  const first = new AbortController();
  const running = buildOnce(builds, "tile", make, first.signal);
  first.abort();
  const returning = buildOnce(builds, "tile", make);
  const waiting = new AbortController();
  const cancelled = buildOnce(builds, "view", make, waiting.signal);
  waiting.abort();
  const replacement = buildOnce(builds, "view", make);

  hold.resolve();
  await assert.rejects(
    cancelled,
    (e) => e instanceof Refused && e.why === "gone",
  );
  assert.equal((await running).value, 1);
  assert.equal((await returning).shared, true);
  assert.equal((await replacement).value, 2);
  assert.equal(runs, 2);
});
