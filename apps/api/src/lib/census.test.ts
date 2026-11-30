import assert from "node:assert/strict";
import { test } from "node:test";
import { censusBlockFinder } from "./census.ts";

/** A fetch that answers with this body and status, and remembers the address it was asked for. */
function fakeFetch(body: unknown, status = 200) {
  const asked: URL[] = [];
  const fetch = (async (input: string | URL | Request) => {
    asked.push(new URL(String(input)));
    return new Response(JSON.stringify(body), { status });
  }) as typeof globalThis.fetch;
  return { fetch, asked };
}

const RALEIGH = { lat: 35.7804, lng: -78.6391 };

test("asks for the 2020 block at the point, and reads its GEOID", async () => {
  const { fetch, asked } = fakeFetch({
    result: {
      geographies: { "Census Blocks": [{ GEOID: "371830501003035" }] },
    },
  });
  assert.equal(await censusBlockFinder({ fetch })(RALEIGH), "371830501003035");
  const params = asked[0]?.searchParams;
  assert.equal(params?.get("x"), "-78.6391");
  assert.equal(params?.get("y"), "35.7804");
  assert.equal(params?.get("vintage"), "Census2020_Current");
  assert.equal(params?.get("layers"), "Census Blocks");
});

test("a point with no block, such as at sea, has none", async () => {
  const { fetch } = fakeFetch({ result: { geographies: {} } });
  assert.equal(await censusBlockFinder({ fetch })(RALEIGH), null);
});

test("anything but a 15-digit GEOID is no block", async () => {
  const { fetch } = fakeFetch({
    result: { geographies: { "Census Blocks": [{ GEOID: "37183'; --" }] } },
  });
  assert.equal(await censusBlockFinder({ fetch })(RALEIGH), null);
});

test("a Census that can't answer throws, so the lookup can say so", async () => {
  const { fetch } = fakeFetch({ errors: ["down"] }, 502);
  await assert.rejects(censusBlockFinder({ fetch })(RALEIGH), /502/);
});
