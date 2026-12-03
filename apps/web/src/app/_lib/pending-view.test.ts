import assert from "node:assert/strict";
import { test } from "node:test";
import { createPendingView } from "./pending-view.ts";

const href = "https://example.org/?at=old&isp=cable#map";

test("Share follows the last completed hand move while the address bar waits", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const view = createPendingView();
  const writes: string[] = [];
  const write = async (at: string) => {
    writes.push(at);
  };
  view.settle("first", write);
  t.mock.timers.tick(200);
  assert.equal(view.shareUrl(href), href.replace("old", "first"));
  view.pause();
  t.mock.timers.tick(700);
  assert.deepEqual(writes, []);
  view.settle("second", write);
  t.mock.timers.tick(399);
  assert.deepEqual(writes, []);
  assert.equal(view.shareUrl(href), href.replace("old", "second"));
  t.mock.timers.tick(1);
  await Promise.resolve();
  assert.deepEqual(writes, ["second"]);
  assert.equal(view.shareUrl(href), href);
});

test("automatic moves preserve a pending hand move, and navigation discards it", (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const view = createPendingView();
  const writes: string[] = [];
  const write = async (at: string) => {
    writes.push(at);
  };
  view.settle(null, write);
  t.mock.timers.tick(400);
  assert.deepEqual(writes, []);
  view.settle("hand", write);
  view.pause();
  view.settle(null, write);
  assert.equal(view.shareUrl(href), href.replace("old", "hand"));
  t.mock.timers.tick(400);
  assert.deepEqual(writes, ["hand"]);
  view.settle("later", write);
  view.reset();
  t.mock.timers.tick(400);
  assert.deepEqual(writes, ["hand"]);
  assert.equal(view.shareUrl(href), href);
});
