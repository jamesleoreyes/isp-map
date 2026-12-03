import assert from "node:assert/strict";
import { test } from "node:test";
import { createReporter, scrub, scrubText } from "./reporter.ts";

const DSN = "https://key123@errors.example.test/42";
const WHERE = {
  requestId: "4f1c",
  method: "GET",
  route: "/v1/:vintage/tiles/:z/:x/:y",
};

/** A fetch that keeps what it's given, and answers as Better Stack does. */
function recorder() {
  const sent: { url: string; body: string }[] = [];
  const fetch: typeof globalThis.fetch = async (input, init) => {
    sent.push({ url: String(input), body: String(init?.body) });
    return new Response(null, { status: 200 });
  };
  return { sent, fetch };
}

/** The event in a report's envelope: the line after the item header that names it. */
function eventIn(body: string) {
  const lines = body.split("\n");
  const at = lines.findIndex((line) => line.includes('"type":"event"'));
  assert.notEqual(at, -1, body);
  return JSON.parse(lines[at + 1] ?? "");
}

async function reportOnce(error: unknown) {
  const { sent, fetch } = recorder();
  const reporter = createReporter({
    dsn: DSN,
    release: "abc123",
    environment: "production",
    fetch,
  });
  reporter.report(error, WHERE);
  await reporter.close(1000);
  assert.equal(sent.length, 1);
  const [report] = sent;
  assert.ok(report);
  return report;
}

test("without Better Stack's address, nothing is sent", async () => {
  const { sent, fetch } = recorder();
  const reporter = createReporter({ environment: "production", fetch });
  reporter.report(new Error("boom"), WHERE);
  await reporter.close(1000);
  assert.equal(sent.length, 0);
});

test("an error goes with its stack, the commit, and where in the API it happened", async () => {
  const report = await reportOnce(new Error("the pool is closed"));
  const url = new URL(report.url);
  assert.equal(
    `${url.origin}${url.pathname}`,
    "https://errors.example.test/api/42/envelope/",
  );
  const event = eventIn(report.body);
  const [exception] = event.exception.values;
  assert.equal(exception.type, "Error");
  assert.equal(exception.value, "the pool is closed");
  assert.ok(exception.stacktrace.frames.length > 0);
  assert.deepEqual(event.tags, WHERE);
  assert.equal(event.release, "abc123");
  assert.equal(event.environment, "production");
  assert.equal(event.platform, "node");
});

test("matching errors from separate requests each carry their request ID", async () => {
  const { sent, fetch } = recorder();
  const reporter = createReporter({
    dsn: DSN,
    environment: "production",
    fetch,
  });
  const ids = ["first", "second"];
  for (const requestId of ids) {
    reporter.report(new Error("the pool is closed"), { ...WHERE, requestId });
  }
  await reporter.close(1000);
  assert.deepEqual(
    sent.map(({ body }) => eventIn(body).tags.requestId).sort(),
    ids,
  );
});

test("a report holds no query and no point, even in an error's cause", async () => {
  const cause = new Error("timed out at 41.8240,-71.4128");
  const error = new Error(
    "GET https://geocoding.geo.census.gov/geocoder?x=-71.4128&y=41.8240 failed",
    { cause },
  );
  const report = await reportOnce(error);
  assert.ok(
    !report.body.includes("41.82") && !report.body.includes("71.41"),
    report.body,
  );
  const values = eventIn(report.body).exception.values.map(
    (value: { value: string }) => value.value,
  );
  assert.deepEqual(values, [
    "timed out at …,…",
    "GET https://geocoding.geo.census.gov/geocoder failed",
  ]);
});

test("text loses a URL's query and fragment, and any number precise enough to place someone", () => {
  assert.equal(
    scrubText("https://api.mapbox.com/search?q=1+Main+St#top failed"),
    "https://api.mapbox.com/search failed",
  );
  assert.equal(scrubText("at (-71.41283, 41.8240)"), "at (…, …)");
  assert.equal(
    scrubText("tile 12/1205/1514 took 1.5 s, 1234.5678 rows"),
    "tile 12/1205/1514 took 1.5 s, 1234.5678 rows",
  );
});

test("a report keeps nothing of the request, whatever put it there", () => {
  const event = scrub({
    type: undefined,
    request: { url: "https://api.ispmapus.com/v1/x?y=1", data: "{}" },
    user: { ip_address: "203.0.113.9" },
    breadcrumbs: [{ message: "clicked" }],
    extra: { body: "{}" },
    server_name: "srv-1",
    message: "near 41.8240",
    exception: { values: [{ type: "Error", value: "at 41.8240" }] },
  });
  assert.deepEqual(JSON.parse(JSON.stringify(event)), {
    message: "near …",
    exception: { values: [{ type: "Error", value: "at …" }] },
  });
});
