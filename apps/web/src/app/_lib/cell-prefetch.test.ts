import assert from "node:assert/strict";
import { test } from "node:test";
import { DEFAULT_FILTER } from "@isp-map/core";
import type { CellAnswer } from "@isp-map/validation";
import { QueryClient } from "@tanstack/react-query";
import { cellQuery } from "./api.ts";
import { cellPrefetchFor, type PrefetchEvent } from "./cell-prefetch.ts";

const answer: CellAnswer = {
  cell: { h3: "a", resolution: 3, homes: 4, matched: 3, boundary: [] },
  isps: [],
};
const cell = cellQuery("release", "a", DEFAULT_FILTER);
const other = cellQuery("release", "b", DEFAULT_FILTER);
const started = "cell_prefetch_started";
const used = "cell_prefetch_used";
function setup() {
  const client = new QueryClient({
    defaultOptions: { queries: { staleTime: Infinity, retryDelay: 0 } },
  });
  const events: PrefetchEvent[] = [];
  return {
    client,
    events,
    ...cellPrefetchFor(client, (name) => events.push(name)),
  };
}

test("a click joins the first hover, with one request and one use", async () => {
  const { client, events, start, select } = setup();
  const gate = Promise.withResolvers<CellAnswer>();
  let calls = 0;
  const options = {
    ...cell,
    queryFn: () => {
      calls++;
      return gate.promise;
    },
  };
  const hover = start(options);
  await start(other);
  select(other);
  select(cell);
  select(cell);
  const click = client.fetchQuery(options);
  gate.resolve(answer);
  await Promise.all([hover, click]);
  await start(options);
  select(cell);
  assert.equal(calls, 1);
  assert.deepEqual(events, [started, used]);
});

test("only the matching release, hexagon and filter can use a completed hover", async () => {
  const { events, start, select } = setup();
  await start({ ...cell, queryFn: async () => answer });
  select(cellQuery("older", "a", DEFAULT_FILTER));
  select(other);
  select(cellQuery("release", "a", { ...DEFAULT_FILTER, tech: ["fiber"] }));
  assert.deepEqual(events, [started]);
  select(cell);
  select(cell);
  assert.deepEqual(events, [started, used]);
});

test("a cache hit, existing fetch, replacement answer or evicted entry earns no credit", async () => {
  const { client, events, start, select } = setup();
  const options = { ...cell, queryFn: async () => answer };
  const click = client.fetchQuery(options);
  await start(options);
  await click;
  await start(options);
  select(cell);
  assert.deepEqual(events, []);
  client.clear();
  await start(options);
  client.setQueryData(cell.queryKey, answer);
  select(cell);
  client.clear();
  await client.fetchQuery(options);
  select(cell);
  assert.deepEqual(events, [started]);
});

test("an abandoned failure has no retry and subsequent demand gets no use credit", async () => {
  const { client, events, start, select } = setup();
  let calls = 0;
  await start({
    ...cell,
    queryFn: async () => {
      calls++;
      throw Error("offline");
    },
  });
  select(cell);
  await client.fetchQuery({ ...cell, queryFn: async () => answer });
  select(cell);
  assert.equal(calls, 1);
  assert.deepEqual(events, [started]);
});

test("a click joining a failing request keeps its retry and counts once", async () => {
  const { client, events, start, select } = setup();
  const gate = Promise.withResolvers<CellAnswer>();
  let calls = 0;
  const options = {
    ...cell,
    queryFn: () => (++calls === 1 ? gate.promise : Promise.resolve(answer)),
  };
  const hover = start(options);
  select(cell);
  const click = client.fetchQuery(options);
  gate.reject(Error("busy"));
  assert.equal(await click, answer);
  await hover;
  select(cell);
  assert.equal(calls, 2);
  assert.deepEqual(events, [started, used]);
});

test("returning to the map with the same query cache can claim an earlier hover", async () => {
  const { client, events, start } = setup();
  await start({ ...cell, queryFn: async () => answer });
  cellPrefetchFor(client, () => assert.fail("second tracker")).select(cell);
  assert.deepEqual(events, [started, used]);
});
