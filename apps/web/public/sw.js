// The site's service worker, served as it is from public/: plain
// JavaScript, with no build step. It keeps the site's own files, so pages
// start quickly, and shows /offline in place of a page that can't load.
//
// It answers only the site's own GET requests. A request to another site,
// Mapbox's and the API's among them, and every request but a GET, a
// lookup's POST included, goes to the network untouched, and nothing it
// answers is ever kept. Nor is a page: each one is asked of the network
// every time, so a deploy shows on the next load and no address is kept.

// The caches are named for this version. Bump it when what they hold
// changes, say when /offline is restyled: the next worker fills its own
// caches, and deletes the old ones as it takes over.
const VERSION = "v1";
const PREFIX = "isp-map-";
const OFFLINE = `${PREFIX}offline-${VERSION}`;
const STATIC = `${PREFIX}static-${VERSION}`;
const FRESH = `${PREFIX}fresh-${VERSION}`;
const OWN = [OFFLINE, STATIC, FRESH];

const OFFLINE_PAGE = "/offline";
// The build's files are named by their content, so each deploy adds new
// ones beside the old. Past this many, about three whole builds, the
// oldest go.
const STATIC_MAX = 100;
// The icons and the manifest, which keep their addresses as they change.
const FRESH_PATH =
  /^\/(?:manifest\.webmanifest|icon\.svg|favicon\.ico|apple-icon\.png|icons\/[^/]+)$/;
// The build's files an HTML page names, and the ones it draws with. A
// browser new enough for this worker never runs a noModule script.
const STATIC_IN_HTML = /\/_next\/static\/[^"'\s\\<>()]+/g;
const DRAWN_WITH = /\.(?:css|js|woff2)(?:\?|$)/;
const NO_MODULE = /<script\b[^>]*\bnomodule\b[^>]*>/gi;

// A new worker, installed once sw.js changes, takes over at once, in every
// open page (skipWaiting, then claim), instead of waiting for them all to
// close. Waiting is for pages whose files a new worker would change under
// them, and none here can be: no page is ever answered from a cache, and
// every file kept is named by its content, so whichever worker answers, a
// page gets the file it asked for. And an app on a phone's home screen is
// rarely closed, so a waiting worker might never start at all.
self.addEventListener("install", (event) => {
  event.waitUntil(keepOfflinePage().then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(takeOver());
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (request.mode === "navigate") {
    event.respondWith(page(event));
  } else if (url.pathname.startsWith("/_next/static/")) {
    event.respondWith(buildFile(event));
  } else if (FRESH_PATH.test(url.pathname)) {
    event.respondWith(freshFile(event));
  }
});

/** Keeps /offline and the styles, scripts and fonts it draws with, so it shows with no network at all. */
async function keepOfflinePage() {
  const response = await fetch(OFFLINE_PAGE, { cache: "reload" });
  if (!keepable(response)) {
    throw new Error(`${OFFLINE_PAGE} answered ${response.status}`);
  }
  const cache = await caches.open(OFFLINE);
  await cache.addAll(drawnWith(await response.clone().text()));
  await cache.put(OFFLINE_PAGE, response);
}

/** The build's files a page's HTML draws with, each once. */
function drawnWith(html) {
  const used = html.replace(NO_MODULE, "");
  const named = (used.match(STATIC_IN_HTML) ?? []).map((url) =>
    url.replaceAll("&amp;", "&"),
  );
  return [...new Set(named.filter((url) => DRAWN_WITH.test(url)))];
}

/**
 * Deletes the caches an earlier version kept, and no one else's: Mapbox
 * keeps its own, from the page. Then lets the browser start a page's
 * request while the worker wakes, and answers every open page.
 */
async function takeOver() {
  const names = await caches.keys();
  const old = names.filter(
    (name) => name.startsWith(PREFIX) && !OWN.includes(name),
  );
  await Promise.all(old.map((name) => caches.delete(name)));
  await self.registration.navigationPreload?.enable();
  await self.clients.claim();
}

/** A page, from the network every time, or /offline when there is none. */
async function page(event) {
  try {
    return (await event.preloadResponse) ?? (await fetch(event.request));
  } catch {
    const cache = await caches.open(OFFLINE);
    return (await cache.match(OFFLINE_PAGE)) ?? Response.error();
  }
}

/** A build file, from the cache once kept, and otherwise from the network, then kept. */
async function buildFile(event) {
  const [built, offline] = await Promise.all([
    caches.open(STATIC),
    caches.open(OFFLINE),
  ]);
  const kept =
    (await built.match(event.request)) ?? (await offline.match(event.request));
  if (kept) return kept;
  const response = await fetch(event.request);
  if (keepable(response)) {
    event.waitUntil(keepBuildFile(built, event.request, response.clone()));
  }
  return response;
}

/** Keeps a build file, and lets the oldest go past STATIC_MAX. */
async function keepBuildFile(cache, request, response) {
  await cache.put(request, response);
  const keys = await cache.keys();
  const over = Math.max(keys.length - STATIC_MAX, 0);
  await Promise.all(keys.slice(0, over).map((key) => cache.delete(key)));
}

/** An icon or the manifest: the copy kept, at once, while the network refreshes it. */
async function freshFile(event) {
  const cache = await caches.open(FRESH);
  const kept = await cache.match(event.request);
  const refreshed = fetch(event.request).then((response) => {
    if (keepable(response)) {
      event.waitUntil(cache.put(event.request, response.clone()));
    }
    return response;
  });
  if (!kept) return refreshed;
  event.waitUntil(refreshed.catch(() => undefined));
  return kept;
}

/** Only a whole answer the worker can read is kept: never an error, nor an opaque one. */
function keepable(response) {
  return response.ok && response.type !== "opaque";
}
