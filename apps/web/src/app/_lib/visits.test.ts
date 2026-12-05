import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { countPrefetch, pathOnly } from "./visits.ts";

describe("pathOnly", () => {
  it("cuts the map's view and the filters from a page's address", () => {
    assert.deepEqual(
      pathOnly({
        type: "pageview",
        url: "https://ispmapus.com/?at=35.78,-78.64,9.5&tech=fiber&down=100",
      }),
      { type: "pageview", url: "https://ispmapus.com/" },
    );
  });

  it("cuts a hash, and keeps the path", () => {
    assert.deepEqual(
      pathOnly({ type: "pageview", url: "https://ispmapus.com/about#credits" }),
      { type: "pageview", url: "https://ispmapus.com/about" },
    );
  });

  it("leaves an address with nothing to cut as it is", () => {
    assert.deepEqual(
      pathOnly({ type: "pageview", url: "https://ispmapus.com/about" }),
      { type: "pageview", url: "https://ispmapus.com/about" },
    );
  });

  it("keeps the rest of an event", () => {
    const event = {
      type: "event",
      url: "https://ispmapus.com/?at=35.78,-78.64,9.5",
      payload: { name: "compare" },
    } as const;
    assert.deepEqual(pathOnly(event), {
      ...event,
      url: "https://ispmapus.com/",
    });
  });
});

it("sends property-free prefetch counts only for a production deployment", () => {
  const seen: unknown[] = [];
  const previous = process.env.NEXT_PUBLIC_VERCEL_ENV;
  const original = Object.getOwnPropertyDescriptor(globalThis, "window");
  Object.defineProperty(globalThis, "window", {
    configurable: true,
    value: { va: (...args: unknown[]) => seen.push(args) },
  });
  try {
    for (const env of ["preview", "development"]) {
      process.env.NEXT_PUBLIC_VERCEL_ENV = env;
      countPrefetch("cell_prefetch_started");
    }
    delete process.env.NEXT_PUBLIC_VERCEL_ENV;
    countPrefetch("cell_prefetch_started");
    process.env.NEXT_PUBLIC_VERCEL_ENV = "production";
    countPrefetch("cell_prefetch_started");
    countPrefetch("cell_prefetch_used");
    assert.deepEqual(seen, [
      ["event", { name: "cell_prefetch_started", options: undefined }],
      ["event", { name: "cell_prefetch_used", options: undefined }],
    ]);
  } finally {
    if (previous === undefined) delete process.env.NEXT_PUBLIC_VERCEL_ENV;
    else process.env.NEXT_PUBLIC_VERCEL_ENV = previous;
    if (original) Object.defineProperty(globalThis, "window", original);
    else Reflect.deleteProperty(globalThis, "window");
  }
});
