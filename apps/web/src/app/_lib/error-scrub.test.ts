import assert from "node:assert/strict";
import { test } from "node:test";
import type { ErrorEvent } from "@sentry/browser";
import { scrub, scrubText } from "./error-scrub.ts";

const PAGE = "https://ispmapus.com/?at=41.824,-71.413,12&tech=fiber#x";

test("a message loses every address's query, the API's paths' included", () => {
  assert.equal(
    scrubText(
      "The API answered 503 for /v1/2026-06/area/isps?bbox=-71.5,41.7,-71.3,41.9&r=8",
    ),
    "The API answered 503 for /v1/2026-06/area/isps",
  );
  assert.equal(
    scrubText(
      "Failed to load https://api.mapbox.com/styles/v1/mapbox/light-v11?access_token=pk.abc",
    ),
    "Failed to load https://api.mapbox.com/styles/v1/mapbox/light-v11",
  );
  assert.equal(
    scrubText("Mapbox search answered 429"),
    "Mapbox search answered 429",
  );
});

test("a message loses any number precise enough to place someone", () => {
  assert.equal(
    scrubText("Invalid LngLat object: (-71.41283, 41.82401)"),
    "Invalid LngLat object: (…, …)",
  );
  assert.equal(
    scrubText("tile 12/1205/1514 at zoom 12.5 took 1234.5678 ms"),
    "tile 12/1205/1514 at zoom 12.5 took 1234.5678 ms",
  );
});

test("a report names the page by its path, and its frames by their files alone", () => {
  const event: ErrorEvent = {
    type: undefined,
    message: "near 41.82401",
    exception: {
      values: [
        {
          type: "TypeError",
          value: "x is undefined",
          stacktrace: {
            frames: [
              { filename: PAGE, function: "?", lineno: 1 },
              {
                filename:
                  "https://ispmapus.com/_next/static/chunks/0a1b.js?dpl=dpl_9",
                abs_path: PAGE,
                function: "draw",
              },
            ],
          },
        },
      ],
    },
  };
  const scrubbed = scrub(event, "/about");
  assert.equal(scrubbed.message, "near …");
  assert.deepEqual(scrubbed.tags, { page: "/about" });
  const frames = scrubbed.exception?.values?.[0]?.stacktrace?.frames ?? [];
  assert.deepEqual(
    frames.map((frame) => [frame.filename, frame.abs_path]),
    [
      ["https://ispmapus.com/", undefined],
      [
        "https://ispmapus.com/_next/static/chunks/0a1b.js",
        "https://ispmapus.com/",
      ],
    ],
  );
  assert.ok(!JSON.stringify(scrubbed).includes("41.82"));
});

test("a report keeps nothing of the visitor, whatever put it there", () => {
  const scrubbed = scrub(
    {
      type: undefined,
      request: {
        url: PAGE,
        headers: { Referer: PAGE, "User-Agent": "Safari" },
      },
      user: { ip_address: "{{auto}}" },
      breadcrumbs: [{ category: "fetch", data: { url: PAGE } }],
      extra: { __serialized__: { query: "1 Main St" } },
      server_name: "localhost",
      tags: { kept: "yes" },
    },
    "/",
  );
  assert.deepEqual(JSON.parse(JSON.stringify(scrubbed)), {
    tags: { kept: "yes", page: "/" },
  });
});

test("coordinates in file paths and the page tag are scrubbed too", () => {
  const path = "/location/41.82401,-71.41283";
  const frame = { filename: `${path}?at=unused`, abs_path: path };
  const event = scrub(
    {
      type: undefined,
      exception: { values: [{ stacktrace: { frames: [frame] } }] },
    },
    path,
  );
  assert.equal(frame.filename, "/location/…,…");
  assert.equal(frame.abs_path, frame.filename);
  assert.equal(event.tags?.page, frame.filename);
});
