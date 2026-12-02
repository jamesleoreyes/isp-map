import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { pathOnly } from "./visits.ts";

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
