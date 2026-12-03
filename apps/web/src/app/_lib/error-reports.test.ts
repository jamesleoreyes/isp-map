import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { type Early, startReporting } from "./error-reports.ts";

const DSN = "https://key@errors.example.test/1";

type Listener = (event: unknown) => void;

/** Just enough of a browser's window: its listeners, and a callback for when it's idle. */
function fakeWindow() {
  const listeners = new Map<string, Listener>();
  let idle = () => {};
  Object.assign(globalThis, {
    window: {
      addEventListener: (name: string, listener: Listener) =>
        listeners.set(name, listener),
      removeEventListener: (name: string, listener: Listener) => {
        if (listeners.get(name) === listener) listeners.delete(name);
      },
      requestIdleCallback: (run: () => void) => {
        idle = run;
        return 1;
      },
    },
  });
  return {
    fire: (name: string, event: unknown) => listeners.get(name)?.(event),
    listening: () => [...listeners.keys()].sort(),
    idle: () => idle(),
  };
}

afterEach(() => {
  Reflect.deleteProperty(globalThis, "window");
});

test("without Better Stack's address, nothing is kept or loaded", () => {
  const page = fakeWindow();
  let loaded = false;
  startReporting("", async () => {
    loaded = true;
    return { start: () => {} };
  });
  assert.deepEqual(page.listening(), []);
  page.idle();
  assert.equal(loaded, false);
});

test("errors before the SDK loads are kept, ten at most, and handed to it", async () => {
  const page = fakeWindow();
  const started = Promise.withResolvers<{ dsn: string; early: Early[] }>();
  startReporting(DSN, async () => ({
    start: (dsn, early) => started.resolve({ dsn, early: [...early] }),
  }));
  const thrown = new Error("thrown");
  page.fire("error", { error: thrown, message: "Uncaught Error: thrown" });
  page.fire("error", { error: null, message: "Script error." });
  page.fire("unhandledrejection", { reason: "no answer" });
  for (let i = 0; i < 20; i++) page.fire("error", { error: new Error(`${i}`) });
  assert.deepEqual(page.listening(), ["error", "unhandledrejection"]);
  page.idle();
  const { dsn, early } = await started.promise;
  assert.equal(dsn, DSN);
  assert.equal(early.length, 10);
  assert.deepEqual(early.slice(0, 3), [
    { error: thrown, rejected: false },
    { error: "Script error.", rejected: false },
    { error: "no answer", rejected: true },
  ]);
  assert.deepEqual(page.listening(), [], "the SDK's own handlers take over");
});

test("when the SDK can't load, nothing more is kept, and the page goes on", async () => {
  const page = fakeWindow();
  const tried = Promise.withResolvers<void>();
  startReporting(DSN, async () => {
    tried.resolve();
    throw new TypeError("Failed to fetch dynamically imported module");
  });
  page.idle();
  await tried.promise;
  await new Promise((done) => setImmediate(done));
  assert.deepEqual(page.listening(), []);
});
