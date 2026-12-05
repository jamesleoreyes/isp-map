// Run against a local production build with the US dataset and Chrome installed:
// pnpm --filter @isp-map/web benchmark:map
// BENCH_URL selects the web server. Each row is a fresh browser context.
import assert from "node:assert/strict";
import { setTimeout as wait } from "node:timers/promises";
import { chromium } from "playwright-core";
import { shortPercent } from "../src/app/_lib/offers.ts";

const url = new URL(process.env.BENCH_URL ?? "http://localhost:3000");
url.search = "at=38,-96,3";
const scenarios = ["quick", "completed", "tap", "disabled", "in-flight"];
const cellPath = /\/v1\/[^/]+\/cells\//;
const coverage = "[data-slot=legend-card]";
const provider = "li .leading-snug";

// Observe frames in the page so the driver round trip doesn't add to either time.
function watchFrames({ coverage, provider }) {
  const times = { origin: performance.timeOrigin };
  window.benchTimes = times;
  window.addEventListener(
    "click",
    (event) => {
      if (event.target.matches(".mapboxgl-canvas"))
        times.click = performance.now();
    },
    true,
  );
  function readPanel(now) {
    const headline = [...document.querySelectorAll("p")].find((p) =>
      p.textContent.includes("of these homes"),
    );
    if (headline?.checkVisibility() && !times.headline) {
      times.headline = now;
      times.share = headline.firstElementChild.textContent;
    }
    if (!times.list && document.querySelector(provider)?.checkVisibility())
      times.list = now;
  }
  function frame() {
    const now = performance.now();
    if (
      !times.coverage &&
      document.querySelector(coverage)?.textContent.includes("homes in view")
    ) {
      times.coverage = now;
    }
    if (times.click) readPanel(now);
    if (!times.list || !times.headline) requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

// Apply the same response delays to both builds. A fast local DB alone can hide a waterfall.
async function timeApi(page) {
  const reads = { meta: 0, cells: 0 };
  page.on("request", (request) => {
    if (/\/v1\/[^/]+\/tiles\//.test(request.url()))
      reads.firstTile ??= Date.now();
  });
  await page.route(/\/v1\/meta(?:\?|$)/, async (route) => {
    reads.meta++;
    const response = await route.fetch();
    assert.ok(response.ok());
    await wait(250);
    await route.fulfill({ response });
  });
  await page.route(cellPath, async (route) => {
    reads.cells++;
    reads.cellStart = Date.now();
    const response = await route.fetch();
    assert.ok(response.ok());
    reads.answer = await response.json();
    await wait(300);
    await route.fulfill({ response });
  });
  return reads;
}

async function select(page, scenario) {
  const canvas = await page.locator(".mapboxgl-canvas").boundingBox();
  const x = Math.round(canvas.x + canvas.width * 0.52);
  const y = Math.round(canvas.y + canvas.height * 0.48);
  if (scenario === "tap") return page.touchscreen.tap(x, y);
  if (scenario === "disabled") {
    // The same dwell at the same point, with a non-mouse pointer ineligible for prefetch.
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Input.dispatchMouseEvent", {
      type: "mouseMoved",
      x,
      y,
      pointerType: "pen",
    });
  } else {
    await page.mouse.move(x, y);
  }
  if (scenario === "disabled" || scenario === "completed") await wait(1000);
  if (scenario === "in-flight") await wait(380);
  await page.mouse.click(x, y);
}

async function visit(browser, scenario) {
  const mobile = scenario === "tap";
  const context = await browser.newContext({
    viewport: mobile
      ? { width: 430, height: 880 }
      : { width: 1440, height: 900 },
    isMobile: mobile,
    hasTouch: mobile,
    serviceWorkers: "block",
  });
  const page = await context.newPage();
  try {
    await page.route("**/_vercel/insights/**", (route) => route.abort());
    const reads = await timeApi(page);
    await page.addInitScript(watchFrames, { coverage, provider });
    await page.goto(url.href, { waitUntil: "domcontentloaded" });
    await page.waitForFunction(() => window.benchTimes.coverage);
    await select(page, scenario);
    await page.waitForFunction(
      () => window.benchTimes.list && window.benchTimes.headline,
    );
    const times = await page.evaluate(() => window.benchTimes);
    const metaMs = await page.evaluate(
      () =>
        performance
          .getEntriesByType("resource")
          .find((entry) => new URL(entry.name).pathname === "/v1/meta")
          .startTime,
    );
    assert.equal(reads.meta, 1);
    assert.equal(reads.cells, 1);
    const { homes, matched } = reads.answer.cell;
    assert.equal(times.share, shortPercent(matched, homes));
    console.log(
      JSON.stringify({
        scenario,
        metadataMs: Math.round(metaMs),
        firstTileMs: Math.round(reads.firstTile - times.origin),
        requestedBeforeClick: reads.cellStart < times.origin + times.click,
        coverageMs: Math.round(times.coverage),
        headlineMs: Math.round(times.headline - times.click),
        providersMs: Math.round(times.list - times.click),
        metaRequests: reads.meta,
        cellRequests: reads.cells,
      }),
    );
  } finally {
    await page.unrouteAll({ behavior: "ignoreErrors" });
    await context.close();
  }
}

const args = ["--enable-webgl", "--enable-unsafe-swiftshader"];
if (process.env.BENCH_HOST_RULES)
  args.push(`--host-resolver-rules=${process.env.BENCH_HOST_RULES}`);
const browser = await chromium.launch({ channel: "chrome", args });
try {
  for (let repeat = 0; repeat < 3; repeat++) {
    for (const scenario of scenarios) await visit(browser, scenario);
  }
} finally {
  await browser.close();
}
