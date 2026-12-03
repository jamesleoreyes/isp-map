import assert from "node:assert/strict";
import { test } from "node:test";
import { createGate, Refused, type RefusedWhy } from "./gate.ts";

/** A promise and the function that settles it. */
function deferred() {
  let resolve = () => {};
  const promise = new Promise<void>((settle) => {
    resolve = settle;
  });
  return { promise, resolve };
}

const refusedFor = (why: RefusedWhy) => (error: unknown) =>
  error instanceof Refused && error.why === why;

test("a few run at once, and the rest in turn", async () => {
  const gate = createGate({ open: 2, queue: 10, waitMs: 1000 });
  const holds = [deferred(), deferred(), deferred()];
  const started: number[] = [];
  const runs = holds.map((hold, i) =>
    gate.run(async () => {
      started.push(i);
      await hold.promise;
      return i;
    }),
  );
  assert.deepEqual(started, [0, 1]);
  holds[0]?.resolve();
  assert.equal(await runs[0], 0);
  assert.deepEqual(started, [0, 1, 2], "the next starts as one ends");
  for (const hold of holds) hold.resolve();
  assert.deepEqual(await Promise.all(runs), [0, 1, 2]);
});

test("a full queue refuses at once", async () => {
  const gate = createGate({ open: 1, queue: 1, waitMs: 1000 });
  const hold = deferred();
  const first = gate.run(() => hold.promise);
  const second = gate.run(async () => "second");
  await assert.rejects(
    gate.run(async () => "third"),
    refusedFor("full"),
  );
  hold.resolve();
  await first;
  assert.equal(await second, "second");
});

test("a wait past its limit is refused", async () => {
  const gate = createGate({ open: 1, queue: 5, waitMs: 20 });
  const hold = deferred();
  const first = gate.run(() => hold.promise);
  await assert.rejects(
    gate.run(async () => "late"),
    refusedFor("slow"),
  );
  hold.resolve();
  await first;
});

test("work whose caller has gone gives up its turn and never runs", async () => {
  const gate = createGate({ open: 1, queue: 5, waitMs: 1000 });
  const hold = deferred();
  const first = gate.run(() => hold.promise);
  const controller = new AbortController();
  let ran = false;
  const waiting = gate.run(async () => {
    ran = true;
  }, controller.signal);
  controller.abort();
  await assert.rejects(waiting, refusedFor("gone"));
  await assert.rejects(
    gate.run(async () => {}, controller.signal),
    refusedFor("gone"),
    "a caller already gone isn't queued",
  );
  hold.resolve();
  await first;
  assert.equal(await gate.run(async () => "after"), "after");
  assert.equal(ran, false);
});
