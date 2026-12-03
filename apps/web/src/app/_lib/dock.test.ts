import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { MapRef } from "react-map-gl/mapbox";
import { createDock, type DockParts, resizeKeepingLeft } from "./dock.ts";

const REM = 16;
// However wide the panel, the map keeps 40rem.
const MAP_LEAST = 40 * REM;

type Slide = {
  keyframes: Keyframe[];
  options: KeyframeAnimationOptions;
  cancelled: boolean;
  finished: Promise<void>;
  finish: () => void;
  cancel: () => void;
};

/**
 * An animation that plays out only when told to. Cancelled, its promise
 * is rejected, quietly, as a browser's is.
 */
function fakeSlide(
  keyframes: Keyframe[],
  options: KeyframeAnimationOptions,
): Slide {
  let done = () => {};
  let fail = (_reason: Error) => {};
  const finished = new Promise<void>((resolve, reject) => {
    done = resolve;
    fail = reject;
  });
  finished.catch(() => {});
  const slide: Slide = {
    keyframes,
    options,
    cancelled: false,
    finished,
    finish: () => done(),
    cancel: () => {
      slide.cancelled = true;
      fail(new Error("AbortError"));
    },
  };
  return slide;
}

/**
 * A page as wide as `width`: its root's widths, the panel they size, the
 * toolbar, and a map that records what's asked of it, its middle where it
 * projects, and moving until it's told to stop.
 */
function fakePage({ width = 1920, moving = false, still = false } = {}) {
  const height = 1080;
  const vars = new Map<string, string>();
  const laidOut = (name: string) =>
    Math.min(Number.parseFloat(vars.get(name) ?? "0") * REM, width - MAP_LEAST);
  const attributes = new Set<string>();
  const slides = { aside: [] as Slide[], toolbar: [] as Slide[] };
  const animates =
    (into: Slide[]) =>
    (keyframes: Keyframe[], options: KeyframeAnimationOptions) => {
      const slide = fakeSlide(keyframes, options);
      into.push(slide);
      return slide;
    };
  const aside = {
    get offsetWidth() {
      return laidOut("--side");
    },
    hasAttribute: (name: string) => attributes.has(name),
    setAttribute: (name: string) => attributes.add(name),
    removeAttribute: (name: string) => attributes.delete(name),
    animate: animates(slides.aside),
  };
  const calls: { name: string; args: unknown[] }[] = [];
  const wide = () => width - laidOut("--dock");
  let drawn = wide();
  let onStop: (() => void) | null = null;
  const map = {
    getContainer: () => ({ clientWidth: wide(), clientHeight: height }),
    getCanvas: () => ({ clientWidth: drawn, clientHeight: height }),
    unproject: (point: [number, number]) => {
      calls.push({ name: "unproject", args: [point] });
      return { lng: point[0], lat: point[1] };
    },
    resize: (...args: unknown[]) => {
      calls.push({ name: "resize", args });
      drawn = wide();
    },
    jumpTo: (...args: unknown[]) => calls.push({ name: "jumpTo", args }),
    getMap: () => ({
      isMoving: () => moving,
      once: (type: string, listener: () => void) => {
        assert.equal(type, "moveend");
        onStop = listener;
      },
    }),
  } as unknown as MapRef;
  const root = {
    style: {
      setProperty: (name: string, value: string) => vars.set(name, value),
    },
  };
  const toolbar = { animate: animates(slides.toolbar) };
  const parts = { root, aside, toolbar, map, still } as unknown as DockParts;
  const stop = () => {
    moving = false;
    onStop?.();
  };
  return { parts, map, vars, attributes, slides, calls, stop, height };
}

const flush = () => new Promise((done) => setImmediate(done));
const names = (calls: readonly { name: string }[]) => calls.map((c) => c.name);
const RESIZED = ["unproject", "resize", "jumpTo"];

describe("resizeKeepingLeft", () => {
  it("finds the map's new middle on it as it's drawn, and centers there, with no event", () => {
    const page = fakePage();
    page.vars.set("--dock", "24rem");
    resizeKeepingLeft(page.map);
    const middle: [number, number] = [(1920 - 384) / 2, page.height / 2];
    assert.deepEqual(page.calls, [
      { name: "unproject", args: [middle] },
      { name: "resize", args: [] },
      {
        name: "jumpTo",
        args: [{ center: { lng: middle[0], lat: middle[1] } }],
      },
    ]);
  });

  it("leaves a map that's already its size alone", () => {
    const page = fakePage();
    resizeKeepingLeft(page.map);
    assert.deepEqual(page.calls, []);
  });
});

describe("createDock", () => {
  it("slides the panel in over the map, then narrows the map once it's in", async () => {
    const page = fakePage();
    createDock().to(27.875, page.parts);
    assert.ok(page.attributes.has("data-shown"));
    assert.equal(page.vars.get("--side"), "27.875rem");
    assert.equal(page.vars.get("--dock"), undefined);
    const [enter] = page.slides.aside;
    const [ride] = page.slides.toolbar;
    assert.deepEqual(enter?.keyframes, [
      { translate: "446px 0" },
      { translate: "0px 0" },
    ]);
    assert.deepEqual(ride?.keyframes, [
      { translate: "0px 0" },
      { translate: "-446px 0" },
    ]);
    assert.equal(ride?.options.fill, "forwards");
    assert.deepEqual(page.calls, []);
    enter?.finish();
    await flush();
    assert.equal(page.vars.get("--dock"), "27.875rem");
    assert.deepEqual(names(page.calls), RESIZED);
    assert.ok(ride?.cancelled);
  });

  it("narrows the map only once it has stopped moving", async () => {
    const page = fakePage({ moving: true });
    createDock().to(27.875, page.parts);
    page.slides.aside[0]?.finish();
    await flush();
    assert.equal(page.vars.get("--dock"), undefined);
    assert.deepEqual(page.calls, []);
    page.stop();
    assert.equal(page.vars.get("--dock"), "27.875rem");
    assert.deepEqual(names(page.calls), RESIZED);
  });

  it("widens the map at once as the panel narrows, the panel sliding to its new edge", () => {
    const page = fakePage({ still: true });
    const dock = createDock();
    dock.to(51.875, page.parts);
    page.calls.length = 0;
    dock.to(27.875, { ...page.parts, still: false });
    assert.equal(page.vars.get("--side"), "27.875rem");
    assert.equal(page.vars.get("--dock"), "27.875rem");
    assert.deepEqual(names(page.calls), RESIZED);
    const back = [{ translate: "-384px 0" }, { translate: "0px 0" }];
    assert.deepEqual(page.slides.aside[0]?.keyframes, back);
    assert.deepEqual(page.slides.toolbar[0]?.keyframes, back);
  });

  it("gives the map its width back at once as the panel closes, and hides the panel once it's out", async () => {
    const page = fakePage({ still: true });
    const dock = createDock();
    dock.to(27.875, page.parts);
    page.calls.length = 0;
    dock.to(0, { ...page.parts, still: false });
    assert.equal(page.vars.get("--dock"), "0rem");
    assert.deepEqual(names(page.calls), RESIZED);
    const [leave] = page.slides.aside;
    assert.deepEqual(leave?.keyframes, [
      { translate: "0px 0" },
      { translate: "446px 0" },
    ]);
    assert.deepEqual(page.slides.toolbar[0]?.keyframes, [
      { translate: "-446px 0" },
      { translate: "0px 0" },
    ]);
    assert.ok(page.attributes.has("data-shown"));
    leave?.finish();
    await flush();
    assert.ok(!page.attributes.has("data-shown"));
    assert.equal(page.vars.get("--side"), "0rem");
    assert.ok(leave?.cancelled);
  });

  it("ends a change still playing as it would have ended, before the next", () => {
    const page = fakePage();
    const dock = createDock();
    dock.to(27.875, page.parts);
    dock.to(51.875, page.parts);
    const [first, second] = page.slides.aside;
    assert.ok(first?.cancelled);
    assert.ok(page.slides.toolbar[0]?.cancelled);
    // The first docked the map, and the second slides in from its edge.
    assert.equal(page.vars.get("--dock"), "27.875rem");
    assert.deepEqual(names(page.calls), RESIZED);
    assert.deepEqual(second?.keyframes, [
      { translate: "384px 0" },
      { translate: "0px 0" },
    ]);
  });

  it("does it all at once where motion is reduced", () => {
    const page = fakePage({ still: true });
    createDock().to(27.875, page.parts);
    assert.ok(page.attributes.has("data-shown"));
    assert.equal(page.vars.get("--dock"), "27.875rem");
    assert.deepEqual(names(page.calls), RESIZED);
    assert.deepEqual(page.slides, { aside: [], toolbar: [] });
  });

  it("makes no move for the width it has", () => {
    const page = fakePage();
    createDock().to(0, page.parts);
    assert.equal(page.vars.size, 0);
    assert.deepEqual(page.calls, []);
  });

  it("docks at once a panel the map has no more room to give", () => {
    const page = fakePage({ width: 1440, still: true });
    const dock = createDock();
    dock.to(51.875, page.parts);
    page.calls.length = 0;
    dock.to(72, { ...page.parts, still: false });
    assert.deepEqual(page.slides.aside, []);
    assert.equal(page.vars.get("--dock"), "72rem");
    assert.deepEqual(page.calls, []);
  });
});
