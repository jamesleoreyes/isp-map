import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import vm from "node:vm";

// public/sw.js, run in a context of its own with what a browser gives a
// service worker stubbed: its global, its caches, the network, and the
// events it answers. Answers are Node's own Response.
const SOURCE = readFileSync(
  new URL("../../../public/sw.js", import.meta.url),
  "utf8",
);
const ORIGIN = "https://ispmapus.com";

type Address = string | { url: string };
type Sent = { url: string; method: string; mode: string };
type Listener = (event: object) => void;
type Fetch = (request: Address, init?: object) => Promise<Response>;

const addressOf = (request: Address) =>
  new URL(typeof request === "string" ? request : request.url, ORIGIN).href;

/** A Cache: its answers by address, in the order they went in. */
class FakeCache {
  entries = new Map<string, Response>();
  #fetch: Fetch;
  constructor(fetch: Fetch) {
    this.#fetch = fetch;
  }
  async match(request: Address) {
    return this.entries.get(addressOf(request))?.clone();
  }
  async put(request: Address, response: Response) {
    // A browser puts a new answer last, in place of any it had.
    this.entries.delete(addressOf(request));
    this.entries.set(addressOf(request), response);
  }
  async addAll(requests: Address[]) {
    const responses = await Promise.all(requests.map((r) => this.#fetch(r)));
    if (responses.some((response) => !response.ok)) {
      throw new TypeError("addAll: an answer wasn't ok");
    }
    requests.forEach((request, at) => {
      this.entries.set(addressOf(request), responses[at]);
    });
  }
  async keys() {
    return [...this.entries.keys()].map((url) => ({ url }));
  }
  async delete(request: Address) {
    return this.entries.delete(addressOf(request));
  }
}

/** The CacheStorage every cache of the origin's is in, the page's own too. */
class FakeCaches {
  stores = new Map<string, FakeCache>();
  #fetch: Fetch;
  constructor(fetch: Fetch) {
    this.#fetch = fetch;
  }
  async open(name: string) {
    const cache = this.stores.get(name) ?? new FakeCache(this.#fetch);
    this.stores.set(name, cache);
    return cache;
  }
  async keys() {
    return [...this.stores.keys()];
  }
  async delete(name: string) {
    return this.stores.delete(name);
  }
}

/** The network: the answers a test sets, a 404 for any other address, and nothing at all while it's down. */
class Network {
  answers = new Map<string, () => Response>();
  asked: string[] = [];
  up = true;
  fetch: Fetch = async (request) => {
    const address = addressOf(request);
    this.asked.push(address);
    // An answer arrives on a later turn, as a real one would, after work
    // the worker didn't wait on is over.
    await new Promise((resolve) => setImmediate(resolve));
    if (!this.up) throw new TypeError("Failed to fetch");
    const answer = this.answers.get(address);
    return answer ? answer() : new Response("Not found", { status: 404 });
  };
  answer(address: string, body: string, status = 200) {
    this.answers.set(addressOf(address), () => new Response(body, { status }));
  }
}

/** Starts sw.js, and dispatches the events a browser would send it. */
function start(net: Network) {
  const listeners = new Map<string, Listener>();
  const caches = new FakeCaches(net.fetch);
  const calls = { skipWaiting: 0, claim: 0, preload: 0 };
  const scope: Record<string, unknown> = {
    location: new URL("/sw.js", ORIGIN),
    addEventListener: (type: string, listener: Listener) => {
      listeners.set(type, listener);
    },
    skipWaiting: async () => {
      calls.skipWaiting += 1;
    },
    clients: {
      claim: async () => {
        calls.claim += 1;
      },
    },
    registration: {
      navigationPreload: {
        enable: async () => {
          calls.preload += 1;
        },
      },
    },
    caches,
    fetch: net.fetch,
    Response,
    URL,
  };
  scope.self = scope;
  const context = vm.createContext(scope);
  vm.runInContext(SOURCE, context, { filename: "public/sw.js" });

  const lifecycle = async (type: "install" | "activate") => {
    const work: Promise<unknown>[] = [];
    listeners.get(type)?.({ waitUntil: (p: Promise<unknown>) => work.push(p) });
    await Promise.all(work);
  };

  return {
    calls,
    caches,
    /** One of sw.js's own constants, such as a cache's name. */
    constant: (name: string): unknown => vm.runInContext(name, context),
    install: () => lifecycle("install"),
    activate: () => lifecycle("activate"),
    /** The worker's answer, or undefined when it leaves the request to the network. */
    async fetch(request: Sent, preloaded?: Response) {
      const seen: { answer?: Promise<Response>; over?: boolean } = {};
      const work: Promise<unknown>[] = [];
      listeners.get("fetch")?.({
        request,
        preloadResponse: Promise.resolve(preloaded),
        respondWith: (answer: Promise<Response>) => {
          seen.answer = answer;
        },
        // As in a browser, the event lasts while its answer or any work it
        // waits on is pending, and no longer.
        waitUntil: (p: Promise<unknown>) => {
          if (seen.over) throw new Error("InvalidStateError: event is over");
          work.push(p);
        },
      });
      if (!seen.answer) return undefined;
      const response = await seen.answer;
      // What it does after answering, some of which it starts as it goes.
      for (let at = 0; at < work.length; at += 1) await work[at];
      seen.over = true;
      return response;
    },
    /** The addresses a cache holds, oldest first. */
    async kept(name: unknown) {
      const cache = caches.stores.get(String(name));
      return cache ? [...cache.entries.keys()] : [];
    },
  };
}

const get = (address: string): Sent => ({
  url: addressOf(address),
  method: "GET",
  mode: "cors",
});
const post = (address: string): Sent => ({ ...get(address), method: "POST" });
const visit = (address: string): Sent => ({
  ...get(address),
  mode: "navigate",
});

const text = async (answer: Promise<Response | undefined>) =>
  (await answer)?.text();

// The shapes Next writes the build's files into a page's HTML: tags, the
// RSC payload's escaped strings, a query, and a noModule script.
const OFFLINE_HTML = [
  '<html><head><link rel="preload" href="/_next/static/media/inter.woff2" as="font"/>',
  '<link rel="stylesheet" href="/_next/static/chunks/site.css?dpl=a&amp;v=1"/>',
  '<script src="/_next/static/chunks/main.js" async=""></script>',
  '<script src="/_next/static/chunks/polyfills.js" noModule=""></script>',
  '<link rel="icon" href="/_next/static/media/logo.png"/></head>',
  "<body><main>No connection</main>",
  '<script>self.__next_f.push([1,"7:\\"/_next/static/chunks/page.js\\"\\n"])</script>',
  '<script>var base="/_next/static/chunks/"</script></body></html>',
].join("");
const DRAWN_WITH = [
  "/_next/static/media/inter.woff2",
  "/_next/static/chunks/site.css?dpl=a&v=1",
  "/_next/static/chunks/main.js",
  "/_next/static/chunks/page.js",
];

/** A network that serves the offline page and the files it draws with. */
function site() {
  const net = new Network();
  net.answer("/offline", OFFLINE_HTML);
  for (const file of DRAWN_WITH) net.answer(file, `file ${file}`);
  return net;
}

describe("the service worker", () => {
  it("leaves other sites and every request but a GET to the network, and keeps nothing of them", async () => {
    const net = site();
    const worker = start(net);
    await worker.install();
    await worker.activate();
    const before = {
      asked: [...net.asked],
      kept: await worker.kept(worker.constant("OFFLINE")),
      caches: await worker.caches.keys(),
    };
    for (const request of [
      get("https://api.mapbox.com/styles/v1/mapbox/light-v11"),
      get("https://api.mapbox.com/search/searchbox/v1/suggest?q=1+main"),
      get("https://api.ispmapus.com/v1/tiles/2025-12/8/72/101.mvt"),
      get("https://api.ispmapus.com/_next/static/chunks/main.js"),
      post("https://events.mapbox.com/events/v2"),
      post("https://api.ispmapus.com/v1/lookup"),
      visit("https://example.com/"),
      post("/"),
      { ...visit("/"), method: "POST" },
      { ...get("/_next/static/chunks/main.js"), method: "HEAD" },
    ]) {
      assert.equal(await worker.fetch(request), undefined, request.url);
    }
    assert.deepEqual(net.asked, before.asked, "it fetched nothing itself");
    assert.deepEqual(await worker.caches.keys(), before.caches);
    assert.deepEqual(
      await worker.kept(worker.constant("OFFLINE")),
      before.kept,
    );
  });

  it("leaves the site's other requests alone too", async () => {
    const worker = start(site());
    for (const address of [
      "/?_rsc=1x2y3",
      "/providers/att.svg",
      "/opengraph-image?955841d6",
      "/robots.txt",
      "/sw.js",
    ]) {
      assert.equal(await worker.fetch(get(address)), undefined, address);
    }
  });

  it("keeps the offline page and the files it draws with as it installs, then takes over at once", async () => {
    const worker = start(site());
    await worker.install();
    assert.deepEqual(await worker.kept(worker.constant("OFFLINE")), [
      ...DRAWN_WITH.map(addressOf),
      addressOf("/offline"),
    ]);
    assert.equal(worker.calls.skipWaiting, 1);
    await worker.activate();
    assert.equal(worker.calls.claim, 1);
    assert.equal(worker.calls.preload, 1);
  });

  it("won't install without the offline page, so it never shows a broken one", async () => {
    const net = site();
    net.answer("/offline", "Server error", 500);
    const worker = start(net);
    await assert.rejects(worker.install());
    assert.equal(worker.calls.skipWaiting, 0);
  });

  it("asks the network for every page, and keeps none", async () => {
    const net = site();
    net.answer("/?isp=7", "the map");
    const worker = start(net);
    await worker.install();
    assert.equal(await text(worker.fetch(visit("/?isp=7"))), "the map");
    assert.equal(await text(worker.fetch(visit("/?isp=7"))), "the map");
    assert.equal(net.asked.filter((a) => a.endsWith("/?isp=7")).length, 2);
    for (const name of await worker.caches.keys()) {
      assert.ok(!(await worker.kept(name)).includes(addressOf("/?isp=7")));
    }
  });

  it("takes a page the browser preloaded while it woke", async () => {
    const net = site();
    const worker = start(net);
    const page = await worker.fetch(visit("/about"), new Response("about"));
    assert.equal(await page?.text(), "about");
    assert.ok(!net.asked.includes(addressOf("/about")));
  });

  it("shows the offline page when the network fails", async () => {
    const net = site();
    const worker = start(net);
    await worker.install();
    await worker.activate();
    net.up = false;
    for (const address of ["/", "/?isp=7&tech=fiber", "/about"]) {
      assert.equal(await text(worker.fetch(visit(address))), OFFLINE_HTML);
    }
  });

  it("gives the browser its own error when it has no offline page", async () => {
    const net = new Network();
    net.up = false;
    const page = await start(net).fetch(visit("/"));
    assert.equal(page?.type, "error");
  });

  it("keeps the build's files, and answers them from its cache from then on", async () => {
    const net = new Network();
    const file = "/_next/static/chunks/0ohs_mxfpf88-.js";
    net.answer(file, "chunk");
    const worker = start(net);
    assert.equal(await text(worker.fetch(get(file))), "chunk");
    net.up = false;
    assert.equal(await text(worker.fetch(get(file))), "chunk");
    assert.equal(await text(worker.fetch(get(file))), "chunk");
    assert.deepEqual(net.asked, [addressOf(file)]);
    assert.deepEqual(await worker.kept(worker.constant("STATIC")), [
      addressOf(file),
    ]);
  });

  it("answers the offline page's files from what it kept, with no network", async () => {
    const net = site();
    const worker = start(net);
    await worker.install();
    net.up = false;
    for (const file of DRAWN_WITH) {
      assert.equal(await text(worker.fetch(get(file))), `file ${file}`);
    }
  });

  it("keeps no error, and no opaque answer", async () => {
    const net = new Network();
    const missing = "/_next/static/chunks/gone.js";
    const opaque = "/_next/static/chunks/opaque.js";
    net.answers.set(addressOf(opaque), () =>
      Object.defineProperties(new Response(null), {
        type: { value: "opaque" },
        status: { value: 0 },
        ok: { value: false },
      }),
    );
    const worker = start(net);
    assert.equal((await worker.fetch(get(missing)))?.status, 404);
    assert.equal((await worker.fetch(get(opaque)))?.type, "opaque");
    assert.deepEqual(await worker.kept(worker.constant("STATIC")), []);
  });

  it("keeps no more than STATIC_MAX of the build's files, and lets the oldest go", async () => {
    const net = new Network();
    const worker = start(net);
    const max = Number(worker.constant("STATIC_MAX"));
    const files = Array.from(
      { length: max + 3 },
      (_, at) => `/_next/static/chunks/${at}.js`,
    );
    for (const file of files) {
      net.answer(file, file);
      await worker.fetch(get(file));
    }
    assert.deepEqual(
      await worker.kept(worker.constant("STATIC")),
      files.slice(3).map(addressOf),
    );
  });

  it("answers the icons and the manifest from its cache while it fetches them again", async () => {
    const net = new Network();
    const worker = start(net);
    const manifest = "/manifest.webmanifest";
    net.answer(manifest, "first");
    assert.equal(await text(worker.fetch(get(manifest))), "first");
    net.answer(manifest, "second");
    assert.equal(await text(worker.fetch(get(manifest))), "first");
    assert.equal(await text(worker.fetch(get(manifest))), "second");
    net.up = false;
    assert.equal(await text(worker.fetch(get(manifest))), "second");
  });

  it("keeps every icon the pages and the manifest name, as Next writes their addresses", async () => {
    const net = new Network();
    const worker = start(net);
    const icons = [
      "/icons/icon-192.png",
      "/icons/maskable-512.png",
      "/icon.svg?icon.2kg8-opjp1zoa.svg",
      "/apple-icon.png?apple-icon.29oh3t6-h1i8t.png",
      "/favicon.ico?favicon.29sfk4q0aq6rt.ico",
    ];
    for (const icon of icons) {
      net.answer(icon, icon);
      assert.equal(await text(worker.fetch(get(icon))), icon);
    }
    assert.deepEqual(
      await worker.kept(worker.constant("FRESH")),
      icons.map(addressOf),
    );
  });

  it("deletes its old caches as it takes over, and no one else's", async () => {
    const worker = start(site());
    await worker.install();
    for (const name of ["isp-map-static-v0", "isp-map-offline-v0"]) {
      await worker.caches.open(name);
    }
    // Mapbox keeps tiles in a cache of its own, from the page.
    await worker.caches.open("mapbox-tiles");
    await worker.activate();
    assert.deepEqual(await worker.caches.keys(), [
      worker.constant("OFFLINE"),
      "mapbox-tiles",
    ]);
    assert.ok(
      (await worker.kept(worker.constant("OFFLINE"))).includes(
        addressOf("/offline"),
      ),
    );
  });
});
