import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createHoverStore } from "./hover-store.ts";
import type { HoveredCell } from "./use-cell-hover.ts";

const cell: HoveredCell = {
  h3: "882a100d2bfffff",
  share: 0.5,
  homes: 844,
  matched: 422,
  best: 3,
};

describe("createHoverStore", () => {
  it("starts with nothing hovered", () => {
    assert.equal(createHoverStore().get(), null);
  });

  it("tells its listeners of a new hexagon, and keeps it", () => {
    const store = createHoverStore();
    let told = 0;
    store.subscribe(() => told++);
    store.set(cell);
    assert.equal(told, 1);
    assert.equal(store.get(), cell);
  });

  it("tells no one when the hexagon says what it said", () => {
    const store = createHoverStore();
    store.set(cell);
    let told = 0;
    store.subscribe(() => told++);
    store.set({ ...cell });
    store.set(cell);
    assert.equal(told, 0);
    assert.equal(store.get(), cell);
  });

  it("tells them when the same hexagon says something new, or is let go", () => {
    const store = createHoverStore();
    store.set(cell);
    let told = 0;
    store.subscribe(() => told++);
    store.set({ ...cell, matched: 844, share: 1 });
    store.set(null);
    store.set(null);
    assert.equal(told, 2);
    assert.equal(store.get(), null);
  });

  it("stops telling a listener once it unsubscribes", () => {
    const store = createHoverStore();
    let told = 0;
    const unsubscribe = store.subscribe(() => told++);
    unsubscribe();
    store.set(cell);
    assert.equal(told, 0);
  });
});
